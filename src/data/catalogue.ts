import { contact } from './contact'
import { products } from './products'
import { supplies } from './supplies'

export const initialCatalogue = { contact, products, supplies }
export type Catalogue = typeof initialCatalogue
