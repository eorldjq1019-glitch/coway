import React, { useState, useRef, useEffect, useId } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { formatWon } from "@/lib/formatMoney";
import { searchProducts, type ProductSearchItem } from "@shared/productSearch";

export interface AdminProductSearchSelectProps {
  products: ProductSearchItem[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
}

export function AdminProductSearchSelect({
  products,
  value,
  onChange,
  disabled,
}: AdminProductSearchSelectProps) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const selectedProduct = products.find((p) => p.id === value);
  const filteredProducts = searchProducts(products, query, 20);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const handleSelect = (product: ProductSearchItem) => {
    onChange(product.id);
    setQuery("");
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleClear = () => {
    onChange("");
    setQuery("");
    setIsOpen(false);
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setActiveIndex(0);
      } else {
        setActiveIndex((prev) => (prev < filteredProducts.length - 1 ? prev + 1 : 0));
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (isOpen) {
        setActiveIndex((prev) => (prev > 0 ? prev - 1 : filteredProducts.length - 1));
      }
    } else if (e.key === "Enter") {
      if (isOpen && activeIndex >= 0 && filteredProducts[activeIndex]) {
        e.preventDefault();
        handleSelect(filteredProducts[activeIndex]);
      }
    } else if (e.key === "Escape") {
      if (isOpen) {
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(false);
        setActiveIndex(-1);
      }
    }
  };

  return (
    <div ref={containerRef} className="admin-prod-search-wrap">
      {selectedProduct ? (
        <div className="admin-prod-search-selected">
          <Input
            value={selectedProduct.name}
            readOnly
            disabled={disabled}
            style={{ minHeight: "44px", paddingRight: "90px", fontSize: "12px", background: "var(--admin-bg, #f9fafb)", cursor: "default" }}
          />
          <button type="button" onClick={handleClear} aria-label="선택 해제" className="admin-prod-search-clear">
            <X size={12} /> 선택 해제
          </button>
        </div>
      ) : (
        <div style={{ position: "relative" }}>
          <Input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={isOpen}
            aria-haspopup="listbox"
            aria-controls={listboxId}
            aria-activedescendant={activeIndex >= 0 && filteredProducts[activeIndex] ? `${listboxId}-opt-${activeIndex}` : undefined}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setIsOpen(true); setActiveIndex(0); }}
            onFocus={() => { setIsOpen(true); setActiveIndex(0); }}
            onKeyDown={handleKeyDown}
            placeholder="제품명 또는 모델명으로 검색"
            disabled={disabled}
            style={{ minHeight: "44px", paddingRight: "36px", fontSize: "12px" }}
          />
          <Search size={14} className="admin-prod-search-icon" />
        </div>
      )}

      {isOpen && !selectedProduct && (
        <div id={listboxId} role="listbox" aria-label="관심 제품 목록" className="admin-prod-search-listbox">
          {filteredProducts.length === 0 ? (
            <div className="admin-prod-search-empty">일치하는 제품이 없습니다</div>
          ) : (
            filteredProducts.map((p, idx) => {
              const isActive = activeIndex === idx;
              return (
                <div
                  key={p.id}
                  id={`${listboxId}-opt-${idx}`}
                  role="option"
                  aria-selected={isActive}
                  className={`admin-prod-search-item ${isActive ? "is-active" : ""}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelect(p)}
                >
                  <div className="admin-prod-search-item-info">
                    <span className="admin-prod-search-item-name">{p.name}</span>
                    {p.model && <span className="admin-prod-search-item-model">{p.model}</span>}
                  </div>
                  <span className="admin-prod-search-item-fee">{formatWon(p.monthlyFee)}</span>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
