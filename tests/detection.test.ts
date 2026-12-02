import { describe, expect, it } from "vitest"
import {
  createEmptyInputDetection,
  createNotRunDetection,
  createUnavailableDetection,
  normalizeChromeDetection,
} from "@/shared/detection"

describe("detection factories", () => {
  it("create explicit non-detected states", () => {
    expect(createNotRunDetection()).toEqual({ status: "not-run" })
    expect(createUnavailableDetection()).toEqual({ status: "unavailable" })
    expect(createEmptyInputDetection()).toEqual({ status: "empty-input" })
  })
})

describe("normalizeChromeDetection", () => {
  it("uses the strongest detected language and canonicalizes it", () => {
    expect(
      normalizeChromeDetection({
        isReliable: true,
        languages: [{ language: "FR", percentage: 91.4 }],
      }),
    ).toEqual({
      status: "detected",
      language: "fr",
      percentage: 91,
      reliable: true,
    })
  })

  it("clamps malformed percentages into the percentage range", () => {
    expect(
      normalizeChromeDetection({
        isReliable: true,
        languages: [{ language: "en", percentage: 140 }],
      }),
    ).toMatchObject({ percentage: 100 })

    expect(
      normalizeChromeDetection({
        isReliable: true,
        languages: [{ language: "en", percentage: Number.NaN }],
      }),
    ).toMatchObject({ percentage: 0 })
  })

  it("returns undetermined when Chrome reports no usable language", () => {
    expect(
      normalizeChromeDetection({ isReliable: false, languages: [] }),
    ).toEqual({ status: "undetermined" })
    expect(
      normalizeChromeDetection({
        isReliable: false,
        languages: [{ language: "und", percentage: 100 }],
      }),
    ).toEqual({ status: "undetermined" })
    expect(
      normalizeChromeDetection({
        isReliable: false,
        languages: [{ percentage: 100 }],
      }),
    ).toEqual({ status: "undetermined" })
  })

  it("returns unavailable for malformed API responses", () => {
    expect(normalizeChromeDetection(undefined)).toEqual({
      status: "unavailable",
    })
    expect(normalizeChromeDetection(null)).toEqual({ status: "unavailable" })
    expect(normalizeChromeDetection("fr")).toEqual({ status: "unavailable" })
  })
})
