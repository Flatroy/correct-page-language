(() => {
  const animationDelay = 500
  const fileInput = document.createElement("input")

  fileInput.type = "file"
  fileInput.accept = "application/json,.json"
  fileInput.style.cssText =
    "position:fixed;top:12px;left:12px;z-index:2147483647;padding:12px;background:#167d3f;color:white;font:14px sans-serif;border-radius:4px"
  fileInput.dataset.cwsLocalePicker = "true"
  document.documentElement.append(fileInput)

  fileInput.addEventListener("change", async (event) => {
    const [file] = event.target.files

    if (!file) {
      console.error("Choose store/localized-descriptions.json")
      return
    }

    const listings = JSON.parse(await file.text())
    await fillStoreListings(listings)
  })

  function sleep(milliseconds) {
    return new Promise((resolve) => setTimeout(resolve, milliseconds))
  }

  function firstXPath(xpath) {
    return document.evaluate(
      xpath,
      document,
      null,
      XPathResult.FIRST_ORDERED_NODE_TYPE,
      null,
    ).singleNodeValue
  }

  function dashboardLocaleCode(locale) {
    const withHyphen = locale.replace("_", "-")
    return withHyphen === "he" ? "iw" : withHyphen
  }

  async function fillStoreListings(listings) {
    const dropdown = firstXPath(
      "//h3[text()='Current editing language']/../../div[2]//div[@jsshadow]/div/div",
    )

    if (!dropdown) {
      console.error(
        "Language dropdown not found. Open the extension's Store Listing tab first.",
      )
      return
    }

    let filled = 0
    let skipped = 0

    for (const [locale, description] of Object.entries(listings)) {
      const code = dashboardLocaleCode(locale)

      dropdown.click()
      await sleep(animationDelay)

      const languageList = firstXPath("//ul[@aria-label='Language']")

      if (!languageList) {
        console.error("Language list not found. Refresh the page and try again.")
        return
      }

      const languageItem = [...languageList.children].find(
        (element) =>
          element.tagName === "LI" && element.getAttribute("data-value") === code,
      )

      if (!languageItem) {
        console.warn(`[${code}] not present in the dashboard language list`)
        skipped++
        document.body.click()
        await sleep(animationDelay)
        continue
      }

      languageItem.click()
      await sleep(animationDelay)

      const textarea = firstXPath("//textarea[@maxlength='16000']")

      if (!textarea) {
        console.warn(`[${code}] detailed-description textarea not found`)
        skipped++
        continue
      }

      textarea.focus()
      textarea.value = description
      textarea.dispatchEvent(new Event("input", { bubbles: true }))
      textarea.dispatchEvent(new Event("change", { bubbles: true }))
      filled++
      console.log(`[${code}] filled ${description.length} characters`)
      await sleep(animationDelay)
    }

    console.log(
      `Done. Filled ${filled} locale(s); skipped ${skipped}. Review several languages, then click "Save draft".`,
    )
  }
})()
