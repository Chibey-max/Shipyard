/**
 * The landing stage's art, as the Forge Gate design ships it: served through the Higgsfield image
 * proxy and the CloudFront clip, not re-hosted here. Both answer with Access-Control-Allow-Origin: *.
 */
const higgs = (file: string, w: number) =>
  `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(`https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/${file}`)}&w=${w}&q=85`;

export const FORGE = {
  /** Straight-on: the iron gate, a molten disc behind its bars, two braziers. 1344 x 752. */
  hero: higgs("hf_20261123_061107_c3030a30-c49e-4b74-be3f-c8a0750c193b.png", 1344),
  /** The same courtyard from a three-quarter angle: the camera move's last frame. */
  s2: higgs("hf_20261123_061140_af2262a5-c52c-472a-be3c-ccfbdf621c3a.png", 1344),
  /** Two charcoal mounds with an orange rim light, on alpha. Used twice, one half each. */
  mounds: higgs("hf_20261123_071757_11ac0e5d-35f5-4e49-bdab-2cee6a7a2ae3.png", 1344),
  /** 2 x 2 sheet: forge hall, lantern workshop, anvil, the gate. */
  cards: higgs("hf_20261123_061140_b66e0e91-d128-4f2f-9076-3a6fee12924e.png", 1024),
  /** 5 s, 24 fps, 121 frames: one camera arc from the hero view to the section 2 view. */
  clip: "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261123_061238_19527355-b1cd-46dc-b72e-6eb7e0efd788.mp4",
} as const;
