/** Business facts shown on public pages. Replace a value only with a confirmed one. */
const TBP = "To be provided";

export const business = {
  companyName: TBP,
  address: TBP,
  supportEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || TBP,
  refundWindow: TBP,
  proRating: TBP,
};
