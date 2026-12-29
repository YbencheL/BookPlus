# LivreMoi.ma — Complete UI/UX & Implementation Specification

## 1. App Concept & Brand Identity
An upgraded, modern editorial e-commerce web application for **LivreMoi.ma**, Morocco's premier online bookstore. The design preserves the familiar, high-density utility of the classic LivreMoi.ma experience—unmistakable red, black, and white branding, ISBN-first search, and clear `MAD` pricing—while upgrading discovery with **real-world (IRL) book photo galleries**, **interactive dropdowns**, **transparent Cash-on-Delivery (COD) estimation**, and **multi-language filtering** (`French`, `English`, `Moroccan`, `Arabic`).

---

## 2. Design System & Tokens
* **Aesthetic & Polarity:** Light mode (`#FFFFFF` canvas), borderless tonal surfaces (`#F5F5F5`), crisp `1px` `#E5E5E5` dividers where needed, and a solid jet-black (`#111111`) navigation bar and footer.
* **Color Palette:**
  * `background` / `surface`: `#FFFFFF`
  * `on-background` / `on-surface`: `#111111` (Jet Black)
  * `surface-container`: `#F5F5F5` (Borderless product & section containers)
  * `surface-variant`: `#E5E5E5`
  * `on-surface-variant`: `#525252`
  * `primary`: `#CC0000` (LivreMoi Red — primary CTAs, active category pill, Messenger-style basket badge)
  * `primary-hover`: `#A30000`
  * `primary-container`: `#FEF2F2` / `on-primary-container`: `#7F1D1D`
  * `secondary`: `#1E5641` (Deep Emerald — `In Stock` badges & pulsing availability dots)
  * `secondary-container`: `#E6F4EE` / `on-secondary-container`: `#003827`
  * `outline`: `#737373` / `outline-variant`: `#E5E5E5`
  * `error`: `#BA1A1A` / `warning`: `#B45309`
* **Typography:** Unified **Inter** (`400`, `500`, `600`, `700`) across all headings, UI labels, and body copy. Use `tabular-nums` for `MAD` prices, ISBN-13s, and delivery timeframes.
* **Spacing & Shape:** `8px` base grid (`4px` micro-step), `max-w-[1280px]` centered desktop container, crisp `4px`–`8px` corners (`rounded`, `rounded-md`, `rounded-lg`), and `9999px` pills (`rounded-full`) for stock/language badges and the basket counter.
* **Motion:** `120ms ease-out` for hover/state transitions (including card hover-lift), `220ms cubic-bezier(0.2, 0, 0, 1)` for dropdowns and carousel/gallery transitions.

---

## 3. Shared App Shell (Consistent Across All Screens)

### Header (2-Row Sticky Shell)
1. **Top Bar (`bg-surface border-b border-outline-variant`, `h-20`):**
   * **Logo:** Official red/black/white `LIVRE MOI.ma` mark (`uploads/screenshot-from-2026-12-28-18-02-45-5724ce.png`).
   * **Search Bar:** Prominent input (`"Title, author, ISBN among 3 Million Products"`) + red `Find` button.
   * **My Account Dropdown Trigger:** Opens `#account-dropdown` with quick links to **My Orders**, **My Favorites**, **Edit Profile**, and **Logout**.
   * **Basket Dropdown Trigger:** Cart icon with Messenger-style intertwined red item counter badge. Clicking opens `#basket-dropdown` showing current items, subtotal in `MAD`, and a `View Basket & Checkout` CTA.
2. **Dark Category Navigation Bar (`bg-on-surface text-surface`, `h-11`):**
   * Contains the 5 core catalog sections **only**: `All Books`, `French Books`, `Books in English`, `Moroccan Books`, `Magazines` (active item highlighted in `#CC0000`).

### Black Footer (`bg-on-surface text-surface`)
* **Col 1 — Brand:** `LIVRE MOI.ma` logo pill + `"1ère librairie en ligne au Maroc — Casablanca & Rabat. Over 3 million books delivered nationwide."`
* **Col 2 — Our Bookstores:** Casablanca (`6 rue Abderrahmane Kawakib, Gauthier`) & Rabat (`3 ave. Atlas, Agdal`).
* **Col 3 — Information:** Links to `FAQ & Delivery Info`, `Contact Us`, `Privacy Policy`, `My Account`.
* **Col 4 — Customer Care:** `contact@livremoi.ma`, `Mon–Sat 09:30–19:30`, and `WhatsApp Support`.
* **Bottom Bar:** Copyright + `Cash on Delivery (COD) & Moroccan Bank Cards Accepted`.

---

## 4. Complete Screen Specifications (10 Screens)

### 1. Home & Discovery (`HomeDiscovery.html`)
* **Left Sidebar:**
  * `CURRENTLY IN STOCK` (`French Selection`, `English Selection`, `Moroccan Edition`, `Gift Sets`).
  * `CATEGORIES` (`Literature & Fiction`, `Personal Development`, `Mangas & Comics`, `Youth & Jeunesse`, `Schooling & Pedagogy`, `Stationery`) + interactive `Show more categories` toggle revealing additional genres.
  * Quick links (`Low prices for adults`, `Low prices for youth`, `Books on sale`).
* **Main Column:**
  * **Trending Tag Strip:** Quick pills (`Mahi Binebine`, `Latest releases`, `One Piece`, `Andre Aciman`, `Sarah Rivens`, `Sarah J Maas`).
  * **Interactive Hero Carousel:** 3-slide auto-rotating showcase with previous/next arrows and dot indicators.
  * **Bestsellers in Morocco:** Borderless `#F5F5F5` container with a 4-column grid of book cards (8+ books). Each card features cover photo, language badge (`FR`, `EN`, `MA`), title, author, `MAD` price, pulsing green `In Stock` dot, ISBN-13, `Add to Cart` button, and subtle hover-lift.
  * **Recently Added — See Books IRL:** Horizontal 5-card strip highlighting real studio photos of books.
  * **Trust & Delivery Strip:** 3-column bar above the footer (`Delivery Across Morocco 24–72h`, `Cash on Delivery (COD)`, `Real Photos of Every Book`).

### 2. Book Detail — IRL Gallery (`BookDetailIRLGallery.html`)
* **Left Column — IRL Photo Gallery:**
  * Large viewer with **Previous / Next arrow buttons** and live **`1 / 5` photo counter**.
  * Thumbnail strip labeled by angle (`Front Cover`, `Back Cover`, `Spine`, `Sample Pages`, `IRL Photo`).
  * **`Preview 1-Photo Book` toggle:** Demonstrates graceful fallback when a book only has a single cover image (hides angle strip & arrows).
* **Right Column — Purchase & Specs Panel:**
  * Title, Author link, `MAD` price, and `In Stock — Ready to Ship` badge (**no star ratings or review counts**).
  * Primary `Add to Cart` button + secondary `Add to Wishlist` button.
  * **Moroccan City Delivery Estimator:** City selector (`Casablanca`, `Rabat`, `Agadir`, `Marrakech`, `Tangier`, etc.) showing shipping fee (`MAD`) and delivery window (`24–48h` / `48–72h`).
  * **Physical Specifications Grid:** ISBN-13, ISBN-10, Language, Format, Page Count, Publisher, Publication Year, Dimensions, Weight.
* **Below the Fold:**
  * Full Synopsis only (**no "Why Buy From LivreMoiPlus?" block and no customer reviews section**).

### 3. Catalog & Search (`CatalogSearch.html`)
* **Search Results Header:** Query summary (e.g., results for `"Metamorphosis"`), total count, active filter chips with remove (`×`), and sort dropdown (`Relevance`, `Price: Low to High`, `Price: High to Low`, `Newest`).
* **Left Filter Sidebar:** Interactive **Language** checkboxes (`English`, `French`, `Arabic`), **Availability** (`In Stock Only`), **Format** (`Paperback`, `Hardcover`, `Pocket`), and **Price Range** (`MAD`).
* **Results Grid:** Consistent borderless book cards with language badges, pulsing stock dots, ISBNs, and `Add to Cart`.

### 4. Basket & Checkout (`CartCheckout.html`)
* **Left Column:**
  * Basket item list with cover thumbnails, `MAD` unit prices, quantity steppers, and remove buttons.
  * Shipping & Delivery form: Contact info, Moroccan city dropdown (updates shipping fee live), and street address.
  * **Payment Method Toggle:** **Cash on Delivery (COD)** vs. **Moroccan Bank Card (CMI)** with clear instructions for each.
* **Right Column:** Sticky Order Summary (`Subtotal`, `Shipping Fee`, `Total in MAD`), `Confirm Order` CTA, and `WhatsApp Support` link.
* **Order Tracking Timeline:** Visual progress steps (`PENDING` → `CONFIRMED` → `PACKING` → `SHIPPED` → `DELIVERED`).

### 5. Sign In & Register (`AuthLoginRegister.html`)
* **2-Column Split Editorial Layout:**
  * **Left Column (Visual Showcase):** Warm editorial collage using real book-on-table studio photos (`book_sample_pages.jpg`, `book_front_cover.jpg`, `book_irl_hand.jpg` — no AI-generated artwork) with store highlights.
  * **Right Column (Auth Card):** Interactive `Sign In` / `Create Account` tab switcher, `Continue with Google` OAuth button, email/password fields, and an inline validation error banner (`#auth-error-alert`).

### 6. My Account (`MyAccount.html`)
* **Account Sidebar / Tabs:** Navigation between Profile, Orders, Favorites, Addresses, Security (2FA), and Privacy (GDPR).
* **Profile & Avatar:** Profile picture upload/remove controls, name, email, phone (`+212`), and preferred language.
* **Shipping Addresses:** Interactive list of saved Moroccan addresses with **Add New Address** form and **Delete Address** actions.
* **Orders & Favorites:** Past orders table with status badges (`Delivered`, `Shipped`) and `My Favorites` book grid with quick `Add to Cart`.
* **Two-Factor Auth (2FA):** Interactive SMS (`+212`) 2FA enable/disable toggle and recovery codes trigger.
* **GDPR & Data Privacy (Moroccan Law 09-08 / CNDP):** Download Personal Data (`JSON`/`CSV`) and Delete Account controls.

### 7. FAQ (`Faq.html`)
* Interactive accordion organized by Delivery & COD, Book Condition & IRL Photos, Returns & Refunds, and Orders & Account.

### 8. Contact Us (`Contact.html`)
* 2-column layout with a customer inquiry form (Name, Email, Order #, Subject, Message) on the left and Casablanca (Gauthier) & Rabat (Agdal) bookstore address cards + WhatsApp Support on the right.

### 9. Privacy Policy (`PrivacyPolicy.html`)
* Clean, readable legal documentation aligned with **Moroccan Law 09-08 (CNDP)** covering data collection, COD/CMI payment security, cookies, and user rights.

### 10. 404 & Error States (`NotFound.html`)
* **404 Page Not Found Hero:** Clear illustration-free editorial banner with `Back to Home` and `Browse All Books` actions.
* **System Error Cards:**
  * **Payment Declined (CMI):** Retry card or switch to Cash on Delivery (COD).
  * **Empty Search Results:** Suggestions to check ISBN/spelling or browse core categories.
  * **Out of Stock Alert:** Notify-me email input when a title is temporarily unavailable.