import styles from "./marketplace-creator-listings.module.css"

type CreatorProduct = {
  id: string
  title: string
  description: string
  priceMinor: number
  currency: "usd" | "mxn"
}

export function MarketplaceCreatorListings({ products, locale, available }: { products: CreatorProduct[]; locale: "es" | "en"; available: boolean }) {
  const english = locale === "en"
  const formatter = (currency: CreatorProduct["currency"]) => new Intl.NumberFormat(
    english ? "en-US" : "es-MX",
    { style: "currency", currency: currency.toUpperCase() },
  )

  return <section className="section" aria-labelledby="creator-listings-title">
    <div className={`container ${styles.container}`}>
      <div className={styles.heading}>
        <div><p className="eyebrow">{english ? "CREATOR PRODUCTS" : "PRODUCTOS DE CREADORES"}</p><h2 id="creator-listings-title">{english ? "Reviewed creator listings" : "Publicaciones revisadas"}</h2></div>
        <p>{english ? "Only editorially approved submissions appear here. Checkout remains disabled." : "Aquí aparecen sólo propuestas aprobadas editorialmente. El checkout sigue desactivado."}</p>
      </div>
      {!available ? <p className={styles.empty}>{english ? "Creator listings are temporarily unavailable. Checkout is disabled." : "Las publicaciones de creadores no están disponibles temporalmente. El checkout sigue desactivado."}</p> : products.length ? <ul className={styles.list}>
        {products.map((product) => <li key={product.id} className={styles.item}>
          <div><h3>{product.title}</h3><p>{product.description}</p></div>
          <div className={styles.price}><strong>{formatter(product.currency).format(product.priceMinor / 100)}</strong><span>{english ? "Purchase unavailable" : "Compra no disponible"}</span></div>
        </li>)}
      </ul> : <p className={styles.empty}>{english ? "No creator products are approved for public listing yet." : "Aún no hay productos de creadores aprobados para mostrarse."}</p>}
    </div>
  </section>
}
