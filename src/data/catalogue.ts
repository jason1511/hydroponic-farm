import { contact } from './contact'
import { products } from './products'
import { supplies } from './supplies'

export type Catalogue = {
  contact: typeof contact
  products: typeof products
  supplies: typeof supplies
  contactLinks?: { name: string; url: string }[]
}

export const initialCatalogue: Catalogue = { contact, products, supplies }
