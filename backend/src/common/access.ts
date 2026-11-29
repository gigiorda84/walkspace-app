// How long a gift voucher unlocks a protected tour (sold vouchers and purchases: forever)
export const ACCESS_DURATION_HOURS = 48;

// Prisma filter for UserTourAccess rows still valid now (expiresAt null = never expires)
export const activeAccess = () => ({
  OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
});
