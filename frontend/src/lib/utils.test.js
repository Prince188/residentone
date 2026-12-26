import { optimizeImageUrl } from "./imageUrl";
import { createIdempotencyKey, withIdempotency } from "./api";

describe("Frontend performance & reliability utilities", () => {
  test("optimizeImageUrl adds f_auto,q_auto for Cloudinary URLs and leaves others untouched", () => {
    const cloud = "https://res.cloudinary.com/demo/image/upload/v123/sample.png";
    expect(optimizeImageUrl(cloud, { width: 720 })).toBe(
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_720/v123/sample.png"
    );
    expect(optimizeImageUrl("/residentone-logo.png")).toBe("/residentone-logo.png");
  });

  test("withIdempotency attaches unique Idempotency-Key headers", () => {
    const k1 = createIdempotencyKey();
    const k2 = createIdempotencyKey();
    expect(k1).not.toBe(k2);
    expect(withIdempotency(k1)).toEqual({
      headers: { "Idempotency-Key": k1 },
    });
  });
});
