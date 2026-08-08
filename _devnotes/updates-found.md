# Modifications found in Logos search page

# AJAX Call

**Case**:

In current extension version (1.4.2), data is fetched using a AJAX request - the page URL appended with isAjax=true query parameter.
On 2026-08-08, this URL no more get a JSON object back bot the full HTML page code.

**Task**:

As 1.5.0 version,

* Review the site logic to isolate the data requests,
* Validate schema
* then adapt the extension app code.

**Data files**:

* [User Settings](https://www.logos.com/api/user/current)
* [Fetch cart](https://www.logos.com/cart/checkout/fetchcart?shouldCreateIfNotFound=false)
* [algolia.net Search](https://b8sx5p4t35-dsn.algolia.net/1/indexes/*/queries?x-algolia-agent=Algolia%20for%20JavaScript%20(5.50.1)%3B%20Search%20(5.50.1)%3B%20Browser%3B%20instantsearch.js%20(4.90.0)%3B%20react%20(16.14.0)%3B%20react-instantsearch%20(7.26.1)%3B%20react-instantsearch-core%20(7.26.1)%3B%20JS%20Helper%20(3.28.0)&x-algolia-api-key=68bc4e01c33ab8b5f01e914570249230&x-algolia-application-id=B8SX5P4T35)
* [algolia.net lite](https://b8sx5p4t35-dsn.algolia.net/1/indexes/*/queries?x-algolia-agent=Algolia%20for%20JavaScript%20(5.50.1)%3B%20Lite%20(5.50.1)%3B%20Browser%3B%20instantsearch.js%20(4.90.0)%3B%20react%20(16.14.0)%3B%20react-instantsearch%20(7.26.1)%3B%20react-instantsearch-core%20(7.26.1)%3B%20JS%20Helper%20(3.28.0)&x-algolia-api-key=68bc4e01c33ab8b5f01e914570249230&x-algolia-application-id=B8SX5P4T35)
* [product pricing](https://www.logos.com/api/user/pricing)
* [products - contains productWishListsByProductId](https://www.logos.com/wishlists/products)

**Review Notes:**

It appears the new product data file is **queries** ones from the algolia.net domain.
