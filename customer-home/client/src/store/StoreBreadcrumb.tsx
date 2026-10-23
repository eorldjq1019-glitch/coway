import React from "react";
import { Link } from "wouter";
import type { StoreCategoryNode } from "@shared/storeTypes";
import { STORE_TEXT } from "./storeTexts";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface StoreBreadcrumbProps {
  items: BreadcrumbItem[];
  className?: string;
}

export function StoreBreadcrumb({ items, className }: StoreBreadcrumbProps) {
  if (!items || items.length === 0) return null;

  return (
    <nav
      className={`mb-6 flex items-center gap-2 text-xs text-muted-foreground ${className || ""}`.trim()}
      aria-label={STORE_TEXT.breadcrumbAriaLabel}
    >
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <React.Fragment key={idx}>
            {idx > 0 && <span>/</span>}
            {item.href && !isLast ? (
              <Link href={item.href} className="hover:text-foreground">
                {item.label}
              </Link>
            ) : (
              <span className="text-foreground truncate">{item.label}</span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}

/**
 * 제품이 속한 카테고리 중 가장 깊은(최하위) 노드를 찾는다.
 * 같은 깊이가 여럿이면 트리 순서 첫 항목을 반환한다.
 */
export function findDeepestCategoryForProduct(
  tree: StoreCategoryNode[] | null | undefined,
  productId: string
): StoreCategoryNode | null {
  if (!tree || !productId) return null;

  type Candidate = {
    node: StoreCategoryNode;
    depth: number;
    order: number;
  };

  const candidates: Candidate[] = [];
  let traversalIndex = 0;

  function walk(nodes: StoreCategoryNode[], depth: number) {
    for (const node of nodes) {
      const currentOrder = traversalIndex++;
      const hasProduct = Array.isArray(node.productIds) && node.productIds.includes(productId);
      if (hasProduct) {
        candidates.push({ node, depth, order: currentOrder });
      }
      if (Array.isArray(node.children) && node.children.length > 0) {
        walk(node.children, depth + 1);
      }
    }
  }

  walk(tree, 0);

  if (candidates.length === 0) return null;

  // 가장 깊은 노드(depth 내림차순), 같은 깊이면 먼저 순회된 노드(order 오름차순)
  candidates.sort((a, b) => {
    if (b.depth !== a.depth) return b.depth - a.depth;
    return a.order - b.order;
  });

  return candidates[0].node;
}

/**
 * 제품 상세 페이지용 브레드크럼 아이템 목록 생성
 */
export function productBreadcrumbItems(
  productName?: string,
  category?: StoreCategoryNode | null
): BreadcrumbItem[] {
  const items: BreadcrumbItem[] = [{ label: STORE_TEXT.home, href: "/" }];
  if (category) {
    items.push({ label: category.name, href: `/c/${category.slug}` });
  }
  if (productName) {
    items.push({ label: productName });
  }
  return items;
}

export default StoreBreadcrumb;
