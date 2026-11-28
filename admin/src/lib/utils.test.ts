import { describe, expect, it } from "vitest";
import { cn, getProfileImageUrl } from "./utils";

describe("cn", () => {
  it("lets later tailwind classes win", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
  });

  it("drops falsy entries", () => {
    expect(cn("text-sm", false, undefined, "font-bold")).toBe("text-sm font-bold");
  });
});

describe("getProfileImageUrl", () => {
  it("returns an empty string without a profile image", () => {
    expect(getProfileImageUrl(undefined, false)).toBe("");
  });

  it("inserts the thumbnail suffix before the extension", () => {
    expect(getProfileImageUrl("user/photo.png", true)).toContain("/user/photo_t.png");
  });
});
