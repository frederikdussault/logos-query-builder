# Correspondance between UI elements and data fields

UI elements in the Logos website search page correspond to specific data fields in the underlying data model. This document outlines the mapping between these UI elements and their respective data fields.

## Filter sections

### Filtre de propriété

Data: facetBrowser.ownershipFilter{}
Filter title: facetBrowser.ownershipFilter.resources.ownershipStatus
Filter values: facetBrowser.ownershipFilter.resources where ["unowned", "owned", "all"]

### Filtres de ressources

Data: facetBrowser.orderedFacetGroups[] - Array of filter categories

Category Item:

* Group Title: facetBrowser.orderedFacetGroups[el].groupDisplayName
* Group category: facetBrowser.orderedFacetGroups[el].groupToken
* Facets: facetBrowser.orderedFacetGroups[el].facets[] - Array of facet items
* Mutually exclusive? - Only one facet can be chosen: facetBrowser.orderedFacetGroups[el].isMutuallyExclusiveFacetGroup

Facet Item: facetBrowser.orderedFacetGroups[el].facets[]

* Name: facetBrowser.orderedFacetGroups[el].facets[fa].displayName
* ID: facetBrowser.orderedFacetGroups[el].facets[fa].id
* Is selected: facetBrowser.orderedFacetGroups[el].facets[fa].isSelected

## Sorting

* Sort options: searchControls.sortOptions[]
  * displayName
  * token

* Limit per page: searchControls.limitOptions[]
  * size


## Product Filters

Data: productsViewModel.products[]

Product Item:

Can be queried with 'query' parameter. Eg skuId -> query=skuId%3A273

Queryable:

* ID: productsViewModel.products[prod].productId - YES
* SKU: productsViewModel.products[prod].skuId - YES
* Price - query=price%3A0.

Maybe...:

* Title: productsViewModel.products[prod].titleHtml - TBD
* Blurb: productsViewModel.products[prod].blurbHtml
* authors: productsViewModel.products[prod].authors
* publicationStatuses: productsViewModel.products[prod].publicationStatuses[] - "Live", "PrePub", "GatheringInterest" - TBD
* isDiscounted

