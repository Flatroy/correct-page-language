import { createApp } from "vue"
import { applyDocumentLocale, t } from "@/shared/i18n"
import App from "./app.vue"
import "../extension.css"

applyDocumentLocale()
document.title = t("optionsTitle")

createApp(App).mount("#app")
