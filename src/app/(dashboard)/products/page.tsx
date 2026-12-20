'use client';

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import RimalTopBar from '@/components/rimal-ui/RimalTopBar';
import RimalCard from '@/components/rimal-ui/RimalCard';
import { Plus, Filter, Download, Package, MoreHorizontal, Edit, Trash2, Loader2, AlertCircle, X, ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { getProductSummaries, deleteProduct } from '@/actions/products';
import { useState } from 'react';
import { toast } from 'react-hot-toast';

export default function ProductsPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const categoryScrollRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef({ isDown: false, startX: 0, scrollLeft: 0, moved: false });
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [products, setProducts] = useState<any[]>([]);
  const [activeCategory, setActiveCategory] = useState('All');
  const [isLoading, setIsLoading] = useState(true);

  const categories = React.useMemo(() => {
    const uniqueCats = Array.from(
      new Set<string>(
        products
          .map((p: any) => (p.category || '').trim())
          .filter((c: string) => c.length > 0)
      )
    );
    return ['All', ...uniqueCats];
  }, [products]);

  const updateCategoryScrollButtons = React.useCallback(() => {
    const el = categoryScrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    if (isLoading) return;
    const el = categoryScrollRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };

    const raf = requestAnimationFrame(updateCategoryScrollButtons);
    el.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('resize', updateCategoryScrollButtons);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('wheel', handleWheel);
      window.removeEventListener('resize', updateCategoryScrollButtons);
    };
  }, [categories, isLoading, updateCategoryScrollButtons]);

  const scrollCategories = (direction: 'left' | 'right') => {
    const el = categoryScrollRef.current;
    if (!el) return;
    const offset = Math.max(200, Math.round(el.clientWidth * 0.65));
    el.scrollBy({ left: direction === 'left' ? -offset : offset, behavior: 'smooth' });
  };

  const handleCategoryMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = categoryScrollRef.current;
    if (!el) return;
    dragStateRef.current = {
      isDown: true,
      startX: e.pageX - el.offsetLeft,
      scrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const handleCategoryMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = categoryScrollRef.current;
    const state = dragStateRef.current;
    if (!el || !state.isDown) return;
    const x = e.pageX - el.offsetLeft;
    const walk = x - state.startX;
    if (Math.abs(walk) > 4) {
      state.moved = true;
    }
    if (state.moved) {
      e.preventDefault();
      el.scrollLeft = state.scrollLeft - walk;
    }
  };

  const handleCategoryMouseUp = () => {
    dragStateRef.current.isDown = false;
  };

  const filteredProducts = React.useMemo(() => {
    if (activeCategory === 'All') return products;
    return products.filter((p: any) => (p.category || '').trim() === activeCategory);
  }, [products, activeCategory]);
  
  // Delete Modal State
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [productToDelete, setProductToDelete] = useState<{id: string, name: string} | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  
  const handleDeleteConfirm = async () => {
    if (!productToDelete) return;
    
    setIsDeleting(true);
    const res = await deleteProduct(productToDelete.id);
    setIsDeleting(false);
    
    if (res.success) {
      toast.success('Product deleted successfully');
      setProducts(prev => prev.filter(p => p.id !== productToDelete.id));
      setShowDeleteModal(false);
      setProductToDelete(null);
    } else {
      toast.error(res.error || 'Failed to delete product');
    }
  };
  
  useEffect(() => {
    getProductSummaries().then(data => {
      setProducts(data);
      setIsLoading(false);
    });

    if (!containerRef.current) return;
    const elements = containerRef.current.querySelectorAll('.animate-on-load');
    
    gsap.fromTo(
      elements,
      { y: 30, opacity: 0 },
      { 
        y: 0, 
        opacity: 1, 
        stagger: 0.05, 
        duration: 0.6, 
        ease: 'power3.out',
      }
    );
  }, []);

  return (
    <div ref={containerRef} className="max-w-[1600px] mx-auto pb-16 font-sans">
      <RimalTopBar 
        title="Product Catalog" 
        subtitle="Manage your inventory and variants" 
        emoji="📦" 
      />

      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 sm:gap-4 mb-6 sm:mb-8 animate-on-load">
        <div className="flex gap-2 sm:gap-3">
          <button className="flex-1 sm:flex-none justify-center px-4 sm:px-5 py-2.5 bg-white border border-gray-200 rounded-full text-[13px] font-semibold text-gray-700 hover:border-gray-300 shadow-[0_4px_15px_rgb(0,0,0,0.02)] transition-all flex items-center gap-2">
            <Filter className="w-4 h-4" /> Filter
          </button>
          <button className="flex-1 sm:flex-none justify-center px-4 sm:px-5 py-2.5 bg-white border border-gray-200 rounded-full text-[13px] font-semibold text-gray-700 hover:border-gray-300 shadow-[0_4px_15px_rgb(0,0,0,0.02)] transition-all flex items-center gap-2">
            <Download className="w-4 h-4" /> Export
          </button>
        </div>
        
        <Link href="/products/add" className="w-full sm:w-auto justify-center px-6 py-2.5 bg-[#33040D] text-white rounded-full text-[13px] font-bold shadow-[0_8px_20px_rgba(51,4,13,0.25)] hover:shadow-[0_8px_25px_rgba(51,4,13,0.35)] hover:-translate-y-0.5 transition-all flex items-center gap-2">
          <Plus className="w-4 h-4" /> Add Product
        </Link>
      </div>

      {/* Category Filter Pills (Desktop + Mobile Scrollable) */}
      <div className="relative w-full min-w-0 mb-4 md:mb-6 animate-on-load group">
        {!isLoading && canScrollLeft && (
          <>
            <div className="pointer-events-none hidden md:block absolute left-0 top-0 bottom-2 w-12 bg-gradient-to-r from-[#F4F6FA] via-[#F4F6FA]/85 to-transparent z-10" />
            <button
              type="button"
              onClick={() => scrollCategories('left')}
              aria-label="Scroll categories left"
              className="hidden md:flex items-center justify-center w-9 h-9 rounded-full bg-white border border-gray-200 text-gray-700 hover:text-[#33040D] hover:border-[#33040D]/30 shadow-md absolute left-1 top-[calc(50%-4px)] -translate-y-1/2 z-20 transition-all cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </>
        )}

        <div
          ref={categoryScrollRef}
          onScroll={updateCategoryScrollButtons}
          onMouseDown={handleCategoryMouseDown}
          onMouseMove={handleCategoryMouseMove}
          onMouseUp={handleCategoryMouseUp}
          onMouseLeave={handleCategoryMouseUp}
          className={`flex items-center gap-2 md:gap-3 overflow-x-auto pb-2 touch-pan-x overscroll-x-contain select-none cursor-grab active:cursor-grabbing md:px-1 [scrollbar-width:thin] [scrollbar-color:rgba(51,4,13,0.18)_transparent] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#33040D]/15 hover:[&::-webkit-scrollbar-thumb]:bg-[#33040D]/35 ${
            canScrollLeft ? 'md:pl-11' : ''
          } ${canScrollRight ? 'md:pr-11' : ''}`}
        >
          {isLoading ? (
            <>
              <div className="h-9 md:h-10 w-16 rounded-full bg-[#33040D]/20 shrink-0 animate-pulse" />
              <div className="h-9 md:h-10 w-24 rounded-full bg-white border border-gray-200 shrink-0 animate-pulse" />
              <div className="h-9 md:h-10 w-28 rounded-full bg-white border border-gray-200 shrink-0 animate-pulse" />
              <div className="h-9 md:h-10 w-20 rounded-full bg-white border border-gray-200 shrink-0 animate-pulse" />
            </>
          ) : (
            categories.map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  if (dragStateRef.current.moved) {
                    dragStateRef.current.moved = false;
                    return;
                  }
                  setActiveCategory(cat);
                }}
                className={`whitespace-nowrap shrink-0 px-4 md:px-6 py-2 md:py-2.5 rounded-full text-[12px] md:text-[13px] font-bold transition-all shadow-sm cursor-pointer ${
                  activeCategory === cat
                    ? 'bg-[#33040D] text-white shadow-[0_4px_10px_rgba(51,4,13,0.25)]'
                    : 'bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-900 border border-transparent hover:border-gray-200'
                }`}
              >
                {cat}
              </button>
            ))
          )}
        </div>

        {!isLoading && canScrollRight && (
          <>
            <div className="pointer-events-none hidden md:block absolute right-0 top-0 bottom-2 w-12 bg-gradient-to-l from-[#F4F6FA] via-[#F4F6FA]/85 to-transparent z-10" />
            <button
              type="button"
              onClick={() => scrollCategories('right')}
              aria-label="Scroll categories right"
              className="hidden md:flex items-center justify-center w-9 h-9 rounded-full bg-white border border-gray-200 text-gray-700 hover:text-[#33040D] hover:border-[#33040D]/30 shadow-md absolute right-1 top-[calc(50%-4px)] -translate-y-1/2 z-20 transition-all cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}
      </div>

      <RimalCard className="animate-on-load !p-0 overflow-hidden" glass>
        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50 border-b border-gray-100">
                <th className="py-5 px-6 text-[12px] font-bold text-gray-400 uppercase tracking-wider">Product Info</th>
                <th className="py-5 px-6 text-[12px] font-bold text-gray-400 uppercase tracking-wider">SKU</th>
                <th className="py-5 px-6 text-[12px] font-bold text-gray-400 uppercase tracking-wider">Category</th>
                <th className="py-5 px-6 text-[12px] font-bold text-gray-400 uppercase tracking-wider">Price</th>
                <th className="py-5 px-6 text-[12px] font-bold text-gray-400 uppercase tracking-wider">Total Stock</th>
                <th className="py-5 px-6 text-[12px] font-bold text-gray-400 uppercase tracking-wider text-center">Status</th>
                <th className="py-5 px-6 text-[12px] font-bold text-gray-400 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-20 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-[#33040D] mx-auto mb-4" />
                    <p className="text-gray-500 font-medium">Loading products...</p>
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-20 text-center">
                    <Package className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-500 font-medium text-lg">
                      {activeCategory === 'All' ? 'No products found' : `No products found in "${activeCategory}"`}
                    </p>
                    {activeCategory === 'All' ? (
                      <Link href="/products/add" className="inline-block mt-4 text-[#33040D] font-bold hover:underline">Add your first product</Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveCategory('All')}
                        className="inline-block mt-4 text-[#33040D] font-bold hover:underline cursor-pointer"
                      >
                        Show all products
                      </button>
                    )}
                  </td>
                </tr>
              ) : filteredProducts.map((product, idx) => (
                <tr key={idx} className="hover:bg-gray-50/50 transition-colors group">
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-[12px] overflow-hidden bg-gray-100 shadow-sm border border-gray-200/50">
                        <img src={product.img} alt={product.name} className="w-full h-full object-cover" />
                      </div>
                      <div>
                        <p className="text-[14px] font-bold text-gray-900 group-hover:text-[#33040D] transition-colors">{product.name}</p>
                        <p className="text-[12px] text-gray-500 font-medium">{product.variantCount} Variants</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-6 text-[13px] font-mono text-gray-500 font-medium">{product.sku}</td>
                  <td className="py-4 px-6 text-[13px] font-medium text-gray-600">{product.category}</td>
                  <td className="py-4 px-6 text-[14px] font-bold text-gray-900">{product.price}</td>
                  <td className="py-4 px-6 text-[14px] font-bold text-gray-700">{product.stock} <span className="text-[11px] text-gray-400 font-medium ml-1">pcs</span></td>
                  <td className="py-4 px-6 text-center">
                    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      product.status === 'Draft' ? 'bg-gray-100 text-gray-600 border border-gray-200' :
                      product.status === 'In Stock' ? 'bg-green-50 text-green-600 border border-green-100' :
                      product.status === 'Low Stock' ? 'bg-orange-50 text-orange-600 border border-orange-100' :
                      'bg-red-50 text-red-600 border border-red-100'
                    }`}>
                      {product.status}
                    </span>
                  </td>
                  <td className="py-4 px-6 text-right">
                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Link href={`/products/edit/${product.id}`} className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-400 hover:text-[#33040D] hover:border-[#33040D] transition-colors shadow-sm">
                        <Edit className="w-3.5 h-3.5" />
                      </Link>
                      <button 
                        onClick={() => {
                          setProductToDelete({ id: product.id, name: product.name });
                          setShowDeleteModal(true);
                        }}
                        className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-400 hover:text-red-500 hover:border-red-500 transition-colors shadow-sm"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-400 hover:text-gray-900 hover:border-gray-300 transition-colors shadow-sm">
                        <MoreHorizontal className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Product Card List View */}
        <div className="md:hidden divide-y divide-gray-100">
          {isLoading ? (
            <div className="py-16 text-center">
              <Loader2 className="w-8 h-8 animate-spin text-[#33040D] mx-auto mb-3" />
              <p className="text-gray-500 font-medium text-sm">Loading products...</p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-16 px-4 text-center">
              <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500 font-medium text-base">
                {activeCategory === 'All' ? 'No products found' : `No products found in "${activeCategory}"`}
              </p>
              {activeCategory === 'All' ? (
                <Link href="/products/add" className="inline-block mt-3 text-[#33040D] font-bold text-sm hover:underline">
                  Add your first product
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveCategory('All')}
                  className="inline-block mt-3 text-[#33040D] font-bold text-sm hover:underline cursor-pointer"
                >
                  Show all products
                </button>
              )}
            </div>
          ) : (
            filteredProducts.map((product, idx) => (
              <div key={idx} className="p-4 flex flex-col gap-3 hover:bg-gray-50/50 transition-colors">
                <div className="flex items-start gap-3">
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-gray-100 shadow-sm border border-gray-200/60 shrink-0">
                    <img src={product.img} alt={product.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-gray-900 leading-snug line-clamp-1">{product.name}</h3>
                      <span className={`shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        product.status === 'Draft' ? 'bg-gray-100 text-gray-600 border border-gray-200' :
                        product.status === 'In Stock' ? 'bg-green-50 text-green-600 border border-green-100' :
                        product.status === 'Low Stock' ? 'bg-orange-50 text-orange-600 border border-orange-100' :
                        'bg-red-50 text-red-600 border border-red-100'
                      }`}>
                        {product.status}
                      </span>
                    </div>
                    
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <span className="text-[11px] font-mono text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">{product.sku}</span>
                      <span className="text-[11px] text-gray-500 font-medium">{product.category}</span>
                      <span className="text-[11px] text-gray-400">•</span>
                      <span className="text-[11px] text-gray-500 font-medium">{product.variantCount} vars</span>
                    </div>

                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-50">
                      <div>
                        <span className="text-sm font-black text-gray-900">{product.price}</span>
                        <span className="text-[11px] text-gray-500 font-medium ml-2">Stock: <strong className="text-gray-800">{product.stock}</strong> pcs</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Link 
                          href={`/products/edit/${product.id}`} 
                          className="px-2.5 py-1.5 rounded-lg bg-gray-50 border border-gray-200 flex items-center gap-1 text-[11px] font-bold text-gray-700 hover:text-[#33040D] hover:border-[#33040D] transition-colors"
                        >
                          <Edit className="w-3 h-3" /> Edit
                        </Link>
                        <button 
                          onClick={() => {
                            setProductToDelete({ id: product.id, name: product.name });
                            setShowDeleteModal(true);
                          }}
                          className="p-1.5 rounded-lg bg-gray-50 border border-gray-200 flex items-center justify-center text-gray-400 hover:text-red-500 hover:border-red-500 transition-colors"
                          aria-label="Delete product"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        
        {/* Pagination Footer */}
        <div className="border-t border-gray-100 px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-[12px] sm:text-[13px] text-gray-500 font-medium">
            {activeCategory === 'All'
              ? `Showing ${products.length} products`
              : `Showing ${filteredProducts.length} of ${products.length} products`}
          </p>
          <div className="flex items-center gap-1.5">
            <button className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 hover:bg-gray-50 hover:text-gray-900 transition-colors shadow-sm">&lt;</button>
            <button className="w-8 h-8 rounded-full bg-[#33040D] text-white font-bold flex items-center justify-center shadow-md text-xs sm:text-sm">1</button>
            <button className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-600 font-medium hover:bg-gray-50 transition-colors shadow-sm text-xs sm:text-sm">2</button>
            <button className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-600 font-medium hover:bg-gray-50 transition-colors shadow-sm text-xs sm:text-sm">3</button>
            <span className="w-8 h-8 flex items-center justify-center text-gray-400">...</span>
            <button className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 hover:bg-gray-50 hover:text-gray-900 transition-colors shadow-sm">&gt;</button>
          </div>
        </div>
      </RimalCard>

      {/* Custom Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-8 w-full max-w-[400px] shadow-2xl relative overflow-hidden animate-in zoom-in-95 duration-200">
            <button 
              onClick={() => {
                setShowDeleteModal(false);
                setProductToDelete(null);
              }} 
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-900 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-6">
                <AlertCircle className="w-8 h-8 text-red-500" />
              </div>
              
              <h2 className="text-[22px] font-black text-gray-900 mb-2">Delete Product?</h2>
              <p className="text-[14px] text-gray-500 font-medium mb-8">
                Are you sure you want to delete <strong className="text-gray-900">{productToDelete?.name}</strong>? This action cannot be undone and will also remove its inventory data.
              </p>
              
              <div className="flex gap-3 w-full">
                <button 
                  onClick={() => {
                    setShowDeleteModal(false);
                    setProductToDelete(null);
                  }}
                  className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-[16px] font-bold text-[14px] hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleDeleteConfirm}
                  disabled={isDeleting}
                  className="flex-1 py-3 bg-red-500 text-white rounded-[16px] font-bold text-[14px] shadow-[0_8px_20px_rgba(239,68,68,0.25)] hover:bg-red-600 hover:shadow-[0_8px_25px_rgba(239,68,68,0.35)] transition-all flex items-center justify-center gap-2 disabled:opacity-70"
                >
                  {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  {isDeleting ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
