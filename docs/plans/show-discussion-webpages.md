# Show saved webpages in Discussions

Follow-up to [#613](https://github.com/rendall/simple-comment/pull/613) at `645af24`. Keep that draft independently reviewable.

## Goal and scope

Let the owner see which webpages have reported each discussion without opening it. In **View discussions**, show the discussion title, then each saved webpage title and its linked address, then the discussion identifier, published comment count and existing date. Leave rows without saved pages free of empty labels. Show all saved pages in their stored order.

## Design and boundaries

Keep the public and publisher-readable [topic queries](../topic-browser.md) unchanged. Extend the existing private, same-origin [connection read](../API.md#connection) with `GET /connection?view=summary`. Reuse the paginated topic query, projection, count and sorting logic after the existing active-owner check. Include only the saved title and URL for each page on the returned rows. Document this additional private response in OpenAPI. Continue using the ordinary list for other viewers and separate-origin API configurations. Preserve the two existing connection reads.

No new collection, writes, dependency, page fetch, polling or per-row requests. Keep the widget, Connect, #612, discussion management and settings unchanged. A stored page is historical information, without a claim that the widget still works there.

## Acceptance and verification

- **A1** Verify one, multiple and absent webpages, exact reading order, independent links, wrapping, keyboard navigation, focus return and intact management controls on desktop and mobile. Use an international path, a reserved escape and long titles. Display the domain and path for HTTPS, preserve ports and show the scheme for HTTP. Keep the exact validated destination. Open external links separately without sending a referrer.
- **A2** Verify the private response requires an active owner, has no publisher CORS access and is never cached. Check missing and expired sessions, non-owner roles, viewer changes and stale results. Prove ordinary topic responses never include saved entries, even for an owner. Render titles as text and reject unsafe URLs.
- **A3** Verify one list request, no extra per-row database reads or writes, bounded results, unchanged counts, search, ordering, pagination and existing connection checks. Measure response growth and verify visitor assets against the base.
- **A4** Run the repository checks, record independent review and any limitations in the draft PR. Coordinate hosted verification with Rendall and leave product acceptance, integration and release separate. Archive the plan and checklist together after acceptance.

— Linnea, Technical Director
