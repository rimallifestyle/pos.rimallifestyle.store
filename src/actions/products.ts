'use server'

import connectToDatabase from '@/lib/rimal-db';
import Product from '@/models/Product';
import Inventory from '@/models/Inventory';
import Transfer from '@/models/Transfer';
import { sendProductAddedPushNotification, sendProductDeletedPushNotification } from '@/lib/onesignal';

export async function searchProducts(query: string) {
  try {
    await connectToDatabase();
    const trimmed = (query || '').trim();
    if (!trimmed) {
      return getAllProducts();
    }

    // Safely escape regex special characters (e.g. parentheses, brackets, hyphens)
    const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const qLower = trimmed.toLowerCase();

    const products = await Product.find({
      $or: [
        { title: { $regex: escaped, $options: 'i' } },
        { slug: { $regex: escaped, $options: 'i' } },
        { category: { $regex: escaped, $options: 'i' } },
        { subCategory: { $regex: escaped, $options: 'i' } },
        { 'variants.sku': { $regex: escaped, $options: 'i' } },
        { 'variants.color': { $regex: escaped, $options: 'i' } },
        { 'variants.size': { $regex: escaped, $options: 'i' } }
      ]
    }).limit(100).lean();

    const flatProducts: any[] = [];
    for (const p of products) {
      const pDoc = p as any;
      const titleMatch = (pDoc.title || '').toLowerCase().includes(qLower);
      const slugMatch = (pDoc.slug || '').toLowerCase().includes(qLower);
      const categoryMatch = (pDoc.category || '').toLowerCase().includes(qLower);

      for (const v of (pDoc.variants || [])) {
        const skuMatch = (v.sku || '').toLowerCase().includes(qLower);
        const colorMatch = (v.color || '').toLowerCase().includes(qLower);
        const sizeMatch = (v.size || '').toLowerCase().includes(qLower);

        if (titleMatch || slugMatch || categoryMatch || skuMatch || colorMatch || sizeMatch) {
          flatProducts.push({
            _id: pDoc._id.toString(),
            name: pDoc.title,
            slug: pDoc.slug,
            sku: v.sku,
            size: v.size || 'Free Size',
            color: v.color || 'Standard',
            price: v.price || 0,
            costPrice: v.costPrice || 0,
            category: pDoc.category || '',
            subCategory: pDoc.subCategory || '',
            isExactSku: (v.sku || '').toLowerCase() === qLower,
            isSkuMatch: skuMatch
          });
        }
      }
    }

    // Sort exact SKU matches first, then partial SKU matches, then others
    flatProducts.sort((a, b) => {
      if (a.isExactSku && !b.isExactSku) return -1;
      if (!a.isExactSku && b.isExactSku) return 1;
      if (a.isSkuMatch && !b.isSkuMatch) return -1;
      if (!a.isSkuMatch && b.isSkuMatch) return 1;
      return 0;
    });

    return JSON.parse(JSON.stringify(flatProducts));
  } catch (error) {
    console.error('Failed to search products:', error);
    return [];
  }
}

export async function getAllProducts() {
  try {
    await connectToDatabase();
    const products = await Product.find({ isActive: { $ne: false } }).sort({ createdAt: -1 }).limit(100).lean();
    
    const flatProducts: any[] = [];
    for (const p of products) {
      for (const v of ((p as any).variants || [])) {
        flatProducts.push({
          _id: (p as any)._id.toString(),
          name: (p as any).title,
          slug: (p as any).slug,
          sku: v.sku,
          size: v.size || 'Free Size',
          color: v.color || 'Standard',
          price: v.price || 0,
          costPrice: v.costPrice || 0,
          category: (p as any).category,
          subCategory: (p as any).subCategory || '',
        });
      }
    }
    return JSON.parse(JSON.stringify(flatProducts));
  } catch (error) {
    console.error('Failed to fetch products:', error);
    return [];
  }
}

export async function getProductSummaries() {
  try {
    await connectToDatabase();
    const products = await Product.find({}).sort({ createdAt: -1 }).lean();
    const inventory = await Inventory.find({}).lean();
    
    const summaries = products.map((p: any) => {
      const productInventory = inventory.filter((i: any) => i.productId?.toString() === p._id.toString());
      
      // Accurately calculate total stock by summing ONLY the product's actual current variations!
      let totalStock = 0;
      if (p.variants && p.variants.length > 0) {
        totalStock = p.variants.reduce((acc: number, v: any) => {
          const whItem = productInventory.find((i: any) => i.sku === v.sku && (i.outletId === null || i.outletId === undefined));
          const outletItems = productInventory.filter((i: any) => i.sku === v.sku && i.outletId !== null && i.outletId !== undefined);
          const whQty = whItem ? (Number(whItem.quantity) || 0) : (v.quantity !== undefined ? (Number(v.quantity) || 0) : 0);
          const outletQty = outletItems.reduce((s: number, i: any) => s + (Number(i.quantity) || 0), 0);
          return acc + whQty + outletQty;
        }, 0);
      } else if (p.totalStock !== undefined) {
        totalStock = p.totalStock;
      }
      
      let status = 'Draft';
      if (p.isActive !== false) {
        status = totalStock > 10 ? 'In Stock' : totalStock > 0 ? 'Low Stock' : 'Out of Stock';
      }

      return {
        id: p._id.toString(),
        slug: p.slug,
        sku: p.variants?.[0]?.sku || 'N/A',
        name: p.title,
        category: p.category,
        subCategory: p.subCategory || '',
        price: `৳ ${p.variants?.[0]?.price || 0}`,
        stock: totalStock,
        status: status,
        img: p.imageUrl || 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=150&q=80',
        variantCount: p.variants?.length || 0,
        productType: p.productType || (p.variants?.length > 1 ? 'variable' : 'simple')
      };
    });
    
    return JSON.parse(JSON.stringify(summaries));
  } catch (error) {
    console.error('Failed to get product summaries:', error);
    return [];
  }
}

export async function createProductWithVariants(data: any) {
  try {
    await connectToDatabase();
    
    // Calculate total stock across all variations
    const totalStock = data.variants.reduce((acc: number, v: any) => acc + (Number(v.quantity) || 0), 0);

    // Create the product
    const newProduct = new Product({
      title: data.title,
      slug: data.slug,
      description: data.description,
      category: data.category,
      subCategory: data.subCategory || '',
      imageUrl: data.imageUrl,
      isActive: data.isActive !== undefined ? data.isActive : true,
      productType: data.productType || (data.variants?.length > 1 ? 'variable' : 'simple'),
      attributes: data.attributes || {},
      totalStock,
      variants: data.variants.map((v: any) => ({
        sku: v.sku,
        size: v.size || 'Free Size',
        color: v.color || 'Standard',
        colorCode: v.colorCode || '#000000',
        price: Number(v.price) || 0,
        costPrice: Number(v.costPrice) || 0,
        quantity: Number(v.quantity) || 0
      }))
    });
    
    await newProduct.save();

    // Create inventory records for each variant
    const inventoryOps = data.variants.map((v: any) => ({
      productId: newProduct._id,
      sku: v.sku,
      quantity: Number(v.quantity) || 0,
      outletId: null // Master warehouse stock
    }));
    
    if (inventoryOps.length > 0) {
      await Inventory.insertMany(inventoryOps);
    }

    // Trigger OneSignal push notification for Product Add
    try {
      await sendProductAddedPushNotification({
        productTitle: data.title,
        variantCount: data.variants?.length || 1,
        category: data.category
      });
    } catch (pushErr) {
      console.error('[OneSignal] Failed preparing/sending product added push:', pushErr);
    }

    return { success: true, product: JSON.parse(JSON.stringify(newProduct)) };
  } catch (error: any) {
    console.error('Failed to create product:', error);
    return { success: false, error: error.message };
  }
}

export async function getProductById(id: string) {
  try {
    await connectToDatabase();
    const product = await Product.findById(id).lean();
    if (!product) return null;
    
    const inventory = await Inventory.find({ productId: id, outletId: null }).lean();
    
    const variants = (product as any).variants.map((v: any) => {
      const inv = inventory.find((i: any) => i.sku === v.sku);
      return {
        ...v,
        quantity: inv ? inv.quantity : (v.quantity !== undefined ? v.quantity : 0)
      };
    });
    
    return JSON.parse(JSON.stringify({ ...product, variants }));
  } catch (error) {
    console.error('Failed to get product by id:', error);
    return null;
  }
}

export async function updateProductWithVariants(id: string, data: any) {
  try {
    await connectToDatabase();
    
    // Calculate total stock across all variations
    const totalStock = data.variants.reduce((acc: number, v: any) => acc + (Number(v.quantity) || 0), 0);

    await Product.findByIdAndUpdate(id, {
      title: data.title,
      slug: data.slug,
      description: data.description,
      category: data.category,
      subCategory: data.subCategory || '',
      imageUrl: data.imageUrl,
      isActive: data.isActive !== undefined ? data.isActive : true,
      productType: data.productType || (data.variants?.length > 1 ? 'variable' : 'simple'),
      attributes: data.attributes || {},
      totalStock,
      variants: data.variants.map((v: any) => ({
        sku: v.sku,
        size: v.size || 'Free Size',
        color: v.color || 'Standard',
        colorCode: v.colorCode || '#000000',
        price: Number(v.price) || 0,
        costPrice: Number(v.costPrice) || 0,
        quantity: Number(v.quantity) || 0
      }))
    });
    
    // Clean up any orphaned inventory records for variants no longer present on this product
    const currentSkus = data.variants.map((v: any) => v.sku);
    await Inventory.deleteMany({
      productId: id,
      outletId: null,
      sku: { $nin: currentSkus }
    });

    // Upsert master warehouse inventory for each current variant
    for (const v of data.variants) {
      await Inventory.findOneAndUpdate(
        { productId: id, sku: v.sku, outletId: null },
        { $set: { quantity: Number(v.quantity) || 0, lastRestocked: new Date() } },
        { upsert: true }
      );

      // Remove stale outlet inventory records that were NOT created by an explicit Transfer dispatch
      const outletInvs = await Inventory.find({ productId: id, sku: v.sku, outletId: { $ne: null } }).lean();
      for (const oInv of outletInvs as any[]) {
        const hasTransfer = await Transfer.exists({ destinationOutletId: oInv.outletId, 'items.sku': v.sku });
        if (!hasTransfer) {
          await Inventory.deleteOne({ _id: oInv._id });
        }
      }
    }
    
    return { success: true };
  } catch (error: any) {
    console.error('Failed to update product:', error);
    return { success: false, error: error.message };
  }
}

export async function deleteProduct(id: string) {
  try {
    await connectToDatabase();
    
    // Check if product exists
    const product = await Product.findById(id);
    if (!product) return { success: false, error: 'Product not found' };
    
    const productTitle = (product as any).title || 'Product';

    // Delete product
    await Product.findByIdAndDelete(id);
    
    // Delete related inventory
    await Inventory.deleteMany({ productId: id });

    // Trigger OneSignal push notification for Product Delete
    try {
      await sendProductDeletedPushNotification({
        productTitle
      });
    } catch (pushErr) {
      console.error('[OneSignal] Failed preparing/sending product deleted push:', pushErr);
    }
    
    return { success: true };
  } catch (error: any) {
    console.error('Failed to delete product:', error);
    return { success: false, error: error.message };
  }
}
