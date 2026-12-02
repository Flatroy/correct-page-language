import { describe, expect, it } from "vitest"
import {
  DEFAULT_MINIMUM_PERCENTAGE,
  MINIMUM_PERCENTAGE_CEILING,
  MINIMUM_PERCENTAGE_FLOOR,
} from "@/shared/constants"
import {
  clampMinimumPercentage,
  DEFAULT_SETTINGS,
  normalizeSettings,
} from "@/shared/settings"

describe("clampMinimumPercentage", () => {
  it("keeps valid values and rounds fractional values", () => {
    expect(clampMinimumPercentage(72.4)).toBe(72)
    expect(clampMinimumPercentage(72.5)).toBe(73)
  })

  it("clamps values to the supported range", () => {
    expect(clampMinimumPercentage(1)).toBe(MINIMUM_PERCENTAGE_FLOOR)
    expect(clampMinimumPercentage(500)).toBe(MINIMUM_PERCENTAGE_CEILING)
  })

  it("uses the default for non-finite numbers", () => {
    expect(clampMinimumPercentage(Number.NaN)).toBe(DEFAULT_MINIMUM_PERCENTAGE)
    expect(clampMinimumPercentage(Number.POSITIVE_INFINITY)).toBe(
      DEFAULT_MINIMUM_PERCENTAGE,
    )
  })
})

describe("normalizeSettings", () => {
  it("returns defaults for missing and malformed storage values", () => {
    expect(normalizeSettings(undefined)).toEqual(DEFAULT_SETTINGS)
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(normalizeSettings("enabled")).toEqual(DEFAULT_SETTINGS)
  })

  it("preserves valid stored booleans and normalizes the threshold", () => {
    expect(
      normalizeSettings({
        enabled: false,
        automaticDetection: false,
        rememberDetected: false,
        minimumPercentage: 500,
      }),
    ).toEqual({
      enabled: false,
      automaticDetection: false,
      rememberDetected: false,
      minimumPercentage: MINIMUM_PERCENTAGE_CEILING,
    })
  })

  it("uses defaults for individual invalid fields", () => {
    expect(
      normalizeSettings({
        enabled: "no",
        automaticDetection: 1,
        rememberDetected: undefined,
        minimumPercentage: "high",
      }),
    ).toEqual(DEFAULT_SETTINGS)
  })
})
