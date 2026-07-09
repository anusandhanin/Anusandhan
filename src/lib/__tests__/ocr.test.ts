import { describe, it, expect } from "bun:test";
import { scoreExtractedText, normalizeOcrText } from "@/integrations/ocr/quality";
import { evaluateNativeText } from "@/integrations/ocr/providers/native";

describe("ocr quality", () => {
  it("rejects too-short text", () => {
    const s = scoreExtractedText("hi");
    expect(s.ok).toBe(false);
    expect(s.reason).toBe("too-short");
  });

  it("accepts a long letter-rich page", () => {
    const good = "The quick brown fox jumps over the lazy dog. ".repeat(50);
    const s = scoreExtractedText(good);
    expect(s.ok).toBe(true);
    expect(s.letterCount).toBeGreaterThan(100);
  });

  it("normalizes whitespace", () => {
    const raw = "line 1  \nline 2\r\n\r\n\r\nline 3";
    const out = normalizeOcrText(raw);
    expect(out).toContain("line 1");
    expect(out).toContain("line 3");
  });
});

describe("native evaluation", () => {
  it("promotes good native text into a native result", () => {
    const text = "Alpha beta gamma. ".repeat(80);
    const { result, quality } = evaluateNativeText({ text });
    expect(quality.ok).toBe(true);
    expect(result?.strategy).toBe("native");
    expect(result?.charCount).toBeGreaterThan(500);
  });

  it("rejects sparse native text", () => {
    const { result } = evaluateNativeText({ text: "  \n \n" });
    expect(result).toBe(null);
  });
});
