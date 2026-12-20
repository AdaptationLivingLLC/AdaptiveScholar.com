/**
 * Single source of truth for product branding.
 * Change PRODUCT_NAME here (or set NEXT_PUBLIC_PRODUCT_NAME) to rename the product.
 */
export const PRODUCT_NAME = process.env.NEXT_PUBLIC_PRODUCT_NAME || "Adaptive Scholar";
export const PLATFORM_NAME = "Adaptive AI";
export const COMPANY_NAME = "Adaptation Living LLC";

/** e.g. "Adaptive Scholar by Adaptive AI — an Adaptation Living LLC company" */
export const PRODUCT_LOCKUP = `${PRODUCT_NAME} by ${PLATFORM_NAME} — an ${COMPANY_NAME} company`;
export const COPYRIGHT_LINE = `© ${new Date().getFullYear()} ${COMPANY_NAME}. All rights reserved. ${PRODUCT_NAME} is a product of ${PLATFORM_NAME}, an ${COMPANY_NAME} company.`;
export const TAGLINE = "Understand any question — step by step.";
