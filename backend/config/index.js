import { productionConfig } from "./production.js"
import { developmentConfig } from "./development.js"

const isProduction = process.env.NODE_ENV === "production"

export const config = isProduction ? productionConfig : developmentConfig

export default config
