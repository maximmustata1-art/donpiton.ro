"""Preview data for the static render of the Don Piton theme.

Only the owner's real media is used. The products are the store's first eight pieces as created in
Shopify on 4 Dec 2026 (titles, euro prices, sizes and materials as the founder wrote them; photos
in the store's Files). Everything here is preview data — nothing in the theme depends on it.
"""

IMG = 'https://d2ol7oe51mr4n9.cloudfront.net/user_3Ljs09w17M3AikKBhKAK1Cv0LO9/'
FILM = 'https://d8j0ntlcm91z4.cloudfront.net/user_3Ljs09w17M3AikKBhKAK1Cv0LO9/'

# Image dimensions are not known offline (the CDN is unreachable from the build box);
# 1200 x 1500 (4:5) is assumed for every photo. Films: real sizes from _notes/media-map.md.
IMG_W, IMG_H = 1200, 1500

FILMS = {
    'hero_jacket': (FILM + 'hf_20261121_201834_e0104a30-0b51-4cee-8e20-35c351b812ca.mp4', 1080, 1920),
    'tile_jacket': (FILM + 'hf_20261121_031646_fd1630e8-13ea-4bc2-8568-008c6bb90b64.mp4', 480, 854),
    'spare_jacket': (FILM + 'hf_20261121_161418_4649043e-28b2-4445-94fa-80e628a360c1.mp4', 480, 854),
    'bags_pedestal': (FILM + 'hf_20261121_152342_9c9acb46-6816-49f8-8174-c42b20b4f622.mp4', 1080, 1920),
    'lizard': (FILM + 'hf_20261127_062300_abf136c0-88fc-4909-abe8-386c96293b8c.mp4', 1080, 1920),
    'boutique': (FILM + 'hf_20261121_202058_2aa5756c-d1b9-4c2f-a658-2d9ddd104522.mp4', 1080, 1920),
    'monogram': (FILM + 'hf_20261125_131041_701fcced-835f-4fe7-89df-695067f0b84c.mp4', 1080, 1920),
    'cardholder_hands': (FILM + 'hf_20261127_152713_fdc22da5-a515-48fc-ac84-d8eada07f796.mp4', 1080, 1920),
    'cardholder_red': (FILM + 'hf_20261127_144259_ad83009a-81ab-4fd9-9fbe-b882dc74ef4a.mp4', 1080, 1920),
}


def img(file, alt):
    return {'type': 'image', 'src': IMG + file, 'alt': alt, 'w': IMG_W, 'h': IMG_H}


def film(key, alt):
    src, w, h = FILMS[key]
    return {'type': 'video', 'src': src, 'alt': alt, 'w': w, 'h': h}


UNCONFIRMED = 'Material to be confirmed'


def shop_img(file, v, alt):
    # a product photo in the store's Files (1792 x 2240)
    return {'type': 'image', 'src': 'https://cdn.shopify.com/s/files/1/1029/3841/1352/files/' + file + '?v=' + v, 'alt': alt, 'w': 1792, 'h': 2240}

# ----------------------------------------------------------------------------- products
# variant: (option values, sku, media index or None)

PRODUCTS = [
    # the store's first pieces, as created in Shopify on 4 Dec (photos in Files, prices in euro;
    # materials as the founder wrote them)
    {
        'handle': 'n001c-black-crocodile-tote-bag',
        'title': 'N°001C black crocodile tote bag',
        'type': 'Tote bag',
        'price': 145000,
        'created_at': '2026-12-04T16:08:00+02:00',
        'tags': ['crocodile', 'N°001'],
        'description': '<p>Size: L<br>Material: crocodile leather, lambskin lining</p>',
        'options': ['Size'],
        'media': [
            shop_img('dp-n001c-black-crocodile-tote-1.jpg', '1796395830', 'N°001C black crocodile tote bag on a travertine plinth'),
        ],
        'variants': [(['L'], '', 0)],
        'metafields': {'leather_type': 'Crocodile leather, lambskin lining'},
    },
    {
        'handle': 'n001c-black-crocodile-backpack',
        'title': 'N°001C black crocodile backpack',
        'type': 'Backpack',
        'price': 75000,
        'created_at': '2026-12-04T16:07:00+02:00',
        'tags': ['crocodile', 'N°001'],
        'description': '<p>Size: OS<br>Material: crocodile leather, lambskin lining</p>',
        'options': ['Size'],
        'media': [
            shop_img('dp-n001c-black-crocodile-backpack-1.jpg', '1796395869', 'N°001C black crocodile backpack with silver zips on a travertine plinth'),
        ],
        'variants': [(['OS'], '', 0)],
        'metafields': {'leather_type': 'Crocodile leather, lambskin lining'},
    },
    {
        'handle': 'n001o-grey-ostrich-bowling-bag',
        'title': 'N°001o grey ostrich bowling bag',
        'type': 'Bowling bag',
        'price': 45000,
        'created_at': '2026-12-04T16:06:00+02:00',
        'tags': ['ostrich', 'N°001'],
        'description': '<p>Size: S (22cm)<br>Material: ostrich leather, lambskin lining</p>',
        'options': ['Size'],
        'media': [
            shop_img('dp-n001o-grey-ostrich-bowling-1.jpg', '1796395869', 'N°001o grey ostrich bowling bag with gold hardware on a travertine plinth'),
        ],
        'variants': [(['S (22cm)'], '', 0)],
        'metafields': {'leather_type': 'Ostrich leather, lambskin lining'},
    },
    {
        'handle': 'n001o-black-ostrich-bowling-bag',
        'title': 'N°001o black ostrich bowling bag',
        'type': 'Bowling bag',
        'price': 45000,
        'created_at': '2026-12-04T16:05:00+02:00',
        'tags': ['ostrich', 'N°001'],
        'description': '<p>Size: S (22cm)<br>Material: ostrich leather, lambskin lining</p>',
        'options': ['Size'],
        'media': [
            shop_img('dp-n001o-black-ostrich-bowling-1.jpg', '1796395871', 'N°001o black ostrich bowling bag with gold hardware on a travertine plinth'),
            shop_img('dp-n001o-black-ostrich-bowling-2.jpg', '1796395871', 'N°001o black ostrich bowling bag carried in one hand with a black lace dress, desert at dusk'),
            shop_img('dp-n001o-black-ostrich-bowling-3.jpg', '1796395872', 'N°001o black ostrich bowling bag held in both hands with a black lace dress, desert at dusk'),
        ],
        'variants': [(['S (22cm)'], '', 0)],
        'metafields': {'leather_type': 'Ostrich leather, lambskin lining'},
    },
    {
        'handle': 'n001o-green-ostrich-bowling-bag',
        'title': 'N°001o green ostrich bowling bag',
        'type': 'Bowling bag',
        'price': 45000,
        'created_at': '2026-12-04T16:04:00+02:00',
        'tags': ['ostrich', 'N°001'],
        'description': '<p>Size: S (22cm)<br>Material: ostrich leather, lambskin lining</p>',
        'options': ['Size'],
        'media': [
            shop_img('dp-n001o-green-ostrich-bowling-1.jpg', '1796395871', 'N°001o green ostrich bowling bag with gold hardware on a travertine plinth'),
            shop_img('dp-n001o-green-ostrich-bowling-2.jpg', '1796395872', 'N°001o green ostrich bowling bag carried with a black lace dress, desert at dusk'),
        ],
        'variants': [(['S (22cm)'], '', 0)],
        'metafields': {'leather_type': 'Ostrich leather, lambskin lining'},
    },
    {
        'handle': 'black-ostrich-mens-wallet',
        'title': "black ostrich men's wallet",
        'type': 'Wallet',
        'price': 30000,
        'created_at': '2026-12-04T16:03:00+02:00',
        'tags': ['ostrich'],
        'description': '<p>Size: OS<br>Material: ostrich leather, lambskin lining</p>',
        'options': ['Size'],
        'media': [
            shop_img('dp-black-ostrich-mens-wallet-1.jpg', '1796395873', "Black ostrich men's bifold wallet on a travertine plinth"),
            shop_img('dp-black-ostrich-mens-wallet-2.jpg', '1796395873', "Black ostrich men's wallet in hand with a black suit, desert at dusk"),
        ],
        'variants': [(['OS'], '', 0)],
        'metafields': {'leather_type': 'Ostrich leather, lambskin lining'},
    },
    {
        'handle': 'brown-crocodile-mens-wallet',
        'title': "brown crocodile men's wallet",
        'type': 'Wallet',
        'price': 35000,
        'created_at': '2026-12-04T16:02:00+02:00',
        'tags': ['crocodile'],
        'description': '<p>Size: OS<br>Material: crocodile leather, lambskin lining</p>',
        'options': ['Size'],
        'media': [
            shop_img('dp-brown-crocodile-mens-wallet-1.jpg', '1796395874', "Brown crocodile men's bifold wallet on a travertine plinth"),
        ],
        'variants': [(['OS'], '', 0)],
        'metafields': {'leather_type': 'Crocodile leather, lambskin lining'},
    },
    {
        'handle': 'brown-hornback-crocodile-mens-wallet',
        'title': "brown hornback crocodile men's wallet",
        'type': 'Wallet',
        'price': 35000,
        'created_at': '2026-12-04T16:01:00+02:00',
        'tags': ['crocodile'],
        'description': '<p>Size: OS<br>Material: crocodile leather, lambskin lining</p>',
        'options': ['Size'],
        'media': [
            shop_img('dp-brown-hornback-crocodile-mens-wallet-1.jpg', '1796395875', "Brown hornback crocodile men's wallet in hand with a black suit, desert at dusk"),
        ],
        'variants': [(['OS'], '', 0)],
        'metafields': {'leather_type': 'Crocodile leather, lambskin lining'},
    },
]

ALL = [p['handle'] for p in PRODUCTS]
BAGS = ['n001c-black-crocodile-tote-bag', 'n001c-black-crocodile-backpack', 'n001o-grey-ostrich-bowling-bag', 'n001o-black-ostrich-bowling-bag', 'n001o-green-ostrich-bowling-bag']
WALLETS = ['black-ostrich-mens-wallet', 'brown-crocodile-mens-wallet', 'brown-hornback-crocodile-mens-wallet']
CROC = ['n001c-black-crocodile-tote-bag', 'n001c-black-crocodile-backpack', 'brown-crocodile-mens-wallet', 'brown-hornback-crocodile-mens-wallet']
OSTRICH = ['n001o-grey-ostrich-bowling-bag', 'n001o-black-ostrich-bowling-bag', 'n001o-green-ostrich-bowling-bag', 'black-ostrich-mens-wallet']
MEN = ['n001c-black-crocodile-backpack'] + WALLETS
WOMEN = ['n001c-black-crocodile-tote-bag', 'n001o-grey-ostrich-bowling-bag', 'n001o-black-ostrich-bowling-bag', 'n001o-green-ostrich-bowling-bag']

COLLECTIONS = [
    {'handle': 'runway', 'title': 'Runway', 'template_suffix': 'runway',
     'description': '<p>Complete looks, head to toe.</p>',
     'products': []},
    {'handle': 'vault', 'title': 'The Vault', 'template_suffix': 'vault',
     'description': '<p>Every piece in 360°, with its real material written on it.</p>',
     'products': []},
    {'handle': 'lzrd-collection', 'title': 'LZRD Collection',
     'description': '<p>The first don piton capsule. #LZRDCollection</p>',
     'products': []},
    # leather pages, as in the store
    {'handle': 'croc', 'title': 'Croc', 'template_suffix': 'croc',
     'description': '<p>Large, square scales laid in rows. Collector pieces.</p>', 'products': CROC},
    {'handle': 'ostrich', 'title': 'Ostrich', 'template_suffix': 'ostrich',
     'description': '<p>Known by the raised dots left by the feathers.</p>', 'products': OSTRICH},
    {'handle': 'lizard', 'title': 'Lizard', 'template_suffix': 'lzrd',
     'description': '<p>Lizard is exotic leather at its most refined: tiny, even scales set like a mosaic, with a quiet sheen that turns with the light.</p>', 'products': []},
    {'handle': 'python', 'title': 'Python', 'template_suffix': 'python',
     'description': '<p>The skin that gave the house its name.</p>', 'products': []},
    {'handle': 'embossed', 'title': 'Embossed', 'template_suffix': 'embossed',
     'description': '<p>Supple cowhide pressed with the grain of an exotic skin: the allure of crocodile or ostrich in a leather made for every day.</p>', 'products': []},
    {'handle': 'bespoke', 'title': 'Bespoke', 'template_suffix': 'bespoke',
     'description': '<p>A bespoke piece is made for one person. You choose the skin and its colour, the size and proportions, the lining, the hardware and the initials; we guide each choice and craft the piece to order, from the first sketch to the final stitch.</p>', 'products': []},
    {'handle': 'men', 'title': 'Men', 'description': '', 'products': MEN},
    {'handle': 'women', 'title': 'Women', 'description': '', 'products': WOMEN},
    {'handle': 'kids', 'title': 'Kids', 'description': '', 'products': []},
    {'handle': 'jackets', 'title': 'Jackets', 'description': '', 'products': []},
    {'handle': 'bags', 'title': 'Bags', 'description': '', 'products': BAGS,
     'image': {'src': 'https://cdn.shopify.com/s/files/1/1029/3841/1352/collections/dp-cat-bags.jpg?v=1796381815', 'w': 1920, 'h': 1080,
               'alt': 'Three bags on a dark pedestal: a grey ostrich-texture vanity case, a pink round lizard-texture bag and a black croc-texture bag, with croc-texture suitcases behind'}},
    {'handle': 'wallets-phone-cases', 'title': 'Wallets & phone cases', 'description': '', 'products': WALLETS},
    {'handle': 'belts-others', 'title': 'Belts & others', 'description': '', 'products': []},
    {'handle': 'genti', 'title': 'Bags', 'description': '', 'products': BAGS},
    {'handle': 'portofele', 'title': 'Wallets', 'description': '', 'products': WALLETS},
    {'handle': 'curele', 'title': 'Belts', 'description': '', 'products': []},
    {'handle': 'accesorii', 'title': 'Accessories', 'description': '', 'products': WALLETS},
    {'handle': 'all', 'title': 'All pieces', 'description': '', 'products': ALL},
]

# list-collections page shows these (Shopify lists every published collection; 'all' is virtual)
LISTED_COLLECTIONS = ['croc', 'ostrich', 'lizard', 'python', 'embossed', 'runway', 'vault', 'lzrd-collection', 'bespoke', 'men', 'women', 'kids', 'jackets', 'bags', 'wallets-phone-cases', 'belts-others']

# ----------------------------------------------------------------------------- menus
LINKLISTS = {
    'donpiton-main': ('don piton main', [
        ('Leathers', '/collections/all', [
            ('Croc', '/collections/croc'),
            ('Ostrich', '/collections/ostrich'),
            ('Lizard', '/collections/lizard'),
            ('Python', '/collections/python'),
            ('Embossed', '/collections/embossed'),
        ]),
        ('Pieces', '/collections/all', [
            ('Jackets', '/collections/jackets'),
            ('Bags', '/collections/bags'),
            ('Wallets & phone cases', '/collections/wallets-phone-cases'),
            ('Belts & others', '/collections/belts-others'),
        ]),
        ('Men, women & kids', '/collections/all', [
            ('Men', '/collections/men'),
            ('Women', '/collections/women'),
            ('Kids', '/collections/kids'),
        ]),
        ('Bespoke', '/collections/bespoke'),
        ('Runway', '/collections/runway'),
        ('The Vault', '/collections/vault'),
        ('About', '/pages/despre'),
    ]),
    'donpiton-shop': ('don piton shop', [
        ('Croc', '/collections/croc'),
        ('Ostrich', '/collections/ostrich'),
        ('Lizard', '/collections/lizard'),
        ('Python', '/collections/python'),
        ('Embossed', '/collections/embossed'),
        ('Men', '/collections/men'),
        ('Women', '/collections/women'),
        ('Kids', '/collections/kids'),
        ('Jackets', '/collections/jackets'),
        ('Bags', '/collections/bags'),
        ('Wallets & phone cases', '/collections/wallets-phone-cases'),
        ('Belts & others', '/collections/belts-others'),
        ('Bespoke', '/collections/bespoke'),
    ]),
    'donpiton-info': ('don piton information', [
        ('About', '/pages/despre'),
        ('Guide', '/pages/ghid'),
        ('FAQ', '/pages/intrebari-frecvente'),
        ('Contact', '/pages/contact'),
    ]),
    'main-menu': ('Main menu', [
        ('Runway', '/collections/runway'),
        ('The Vault', '/collections/vault'),
        ('LZRD Collection', '/collections/lzrd-collection'),
        ('Despre', '/pages/despre'),
        ('Jurnal', '/blogs/jurnal'),
        ('Contact', '/pages/contact'),
    ]),
    'footer': ('Information', [
        ('About', '/pages/despre'),
        ('Guide', '/pages/ghid'),
        ('FAQ', '/pages/intrebari-frecvente'),
        ('Contact', '/pages/contact'),
        ('Journal', '/blogs/jurnal'),
    ]),
}

# ----------------------------------------------------------------------------- store files
# Content → Files on the store (images['name'] in Liquid). Real photos: croc, ostrich and lizard
# close-ups, and the python texture, skin and head made from the founder's python skin photos.
SHOPIFY_FILES = 'https://cdn.shopify.com/s/files/1/1029/3841/1352/files/'
# non-image files in the store's Content → Files, as `file_url` returns them (fonts, 3 Dec)
STORE_FILES = {
    'dp-tenor-sans-latin-400.woff2': SHOPIFY_FILES + 'dp-tenor-sans-latin-400.woff2?v=1796329146',
    'dp-tenor-sans-latin-ext-400.woff2': SHOPIFY_FILES + 'dp-tenor-sans-latin-ext-400.woff2?v=1796329147',
}
FILES = {
    'dp-leather-croc.png': (SHOPIFY_FILES + 'dp-leather-croc.png?v=1796177848&width=1800', 2688, 1520, 'Crocodile leather close-up'),
    'dp-leather-ostrich.jpg': (SHOPIFY_FILES + 'dp-leather-ostrich.jpg?v=1796177844&width=1672', 1672, 941, 'Ostrich leather close-up'),
    'dp-leather-lizard.png': (SHOPIFY_FILES + 'dp-leather-lizard.png?v=1796177849&width=1800', 2688, 1520, 'Lizard leather close-up'),
    'dp-leather-python-2.png': (SHOPIFY_FILES + 'dp-leather-python-2.png?v=1796178122&width=1800', 2688, 1520, 'Python leather close-up'),
    'dp-python-skin-2.png': (SHOPIFY_FILES + 'dp-python-skin-2.png?v=1796178121&width=1800', 2688, 1152, 'Python skin from above'),
    'dp-python-head-2.png': (SHOPIFY_FILES + 'dp-python-head-2.png?v=1796178121&width=700', 2048, 2048, 'Python head from above'),
    # 3 Dec: the leather galleries (AI-generated images) and the cowhide render
    'dp-gal-croc-01.png': (SHOPIFY_FILES + 'dp-gal-croc-01.png?v=1796318551&width=1400', 1792, 2240, 'A woman in black lace holding the white crocodile dome bag in the desert'),
    'dp-gal-croc-02.png': (SHOPIFY_FILES + 'dp-gal-croc-02.png?v=1796318551&width=1400', 1792, 2240, 'White crocodile dome bag on a travertine plinth'),
    'dp-gal-croc-03.png': (SHOPIFY_FILES + 'dp-gal-croc-03.png?v=1796318551&width=1400', 1792, 2240, 'Black glazed crocodile tote on a travertine plinth'),
    'dp-gal-croc-04.png': (SHOPIFY_FILES + 'dp-gal-croc-04.png?v=1796318551&width=1400', 1792, 2240, 'A man in black carrying the black hornback crocodile backpack'),
    'dp-gal-croc-05.png': (SHOPIFY_FILES + 'dp-gal-croc-05.png?v=1796318551&width=1400', 1792, 2240, 'Black hornback crocodile backpack on a travertine plinth'),
    'dp-gal-croc-06.png': (SHOPIFY_FILES + 'dp-gal-croc-06.png?v=1796318551&width=1400', 1792, 2240, 'A seated man holding a brown hornback crocodile wallet'),
    'dp-gal-croc-07.png': (SHOPIFY_FILES + 'dp-gal-croc-07.png?v=1796318551&width=1400', 1792, 2240, 'White crocodile tote on a travertine plinth'),
    'dp-gal-croc-08.png': (SHOPIFY_FILES + 'dp-gal-croc-08.png?v=1796318551&width=1400', 1792, 2240, 'Brown hornback crocodile bifold wallet'),
    'dp-gal-croc-09.png': (SHOPIFY_FILES + 'dp-gal-croc-09.png?v=1796318551&width=1400', 1792, 2240, 'A man holding a brown crocodile wallet at his chest'),
    'dp-gal-croc-10.png': (SHOPIFY_FILES + 'dp-gal-croc-10.png?v=1796318551&width=1400', 1792, 2240, 'Brown hornback crocodile wallet, full hornback cut'),
    'dp-gal-croc-11.png': (SHOPIFY_FILES + 'dp-gal-croc-11.png?v=1796318551&width=1400', 1792, 2240, 'Brown crocodile wallet cut from the head of the skin'),
    'dp-gal-croc-12.png': (SHOPIFY_FILES + 'dp-gal-croc-12.png?v=1796318551&width=1400', 1792, 2240, 'Brown crocodile belly wallet'),
    'dp-gal-ostrich-01.png': (SHOPIFY_FILES + 'dp-gal-ostrich-01.png?v=1796318551&width=1400', 1792, 2240, 'A woman in black lace holding the white ostrich bowling bag'),
    'dp-gal-ostrich-02.png': (SHOPIFY_FILES + 'dp-gal-ostrich-02.png?v=1796318551&width=1400', 1792, 2240, 'Grey ostrich bowling bag on a travertine plinth'),
    'dp-gal-ostrich-03.png': (SHOPIFY_FILES + 'dp-gal-ostrich-03.png?v=1796318551&width=1400', 1792, 2240, 'White ostrich bowling bag on a travertine plinth'),
    'dp-gal-ostrich-04.png': (SHOPIFY_FILES + 'dp-gal-ostrich-04.png?v=1796318551&width=1400', 1792, 2240, 'A seated woman with the pink ostrich bowling bag'),
    'dp-gal-ostrich-05.png': (SHOPIFY_FILES + 'dp-gal-ostrich-05.png?v=1796318551&width=1400', 1792, 2240, 'Pink ostrich bowling bag on a travertine plinth'),
    'dp-gal-ostrich-06.png': (SHOPIFY_FILES + 'dp-gal-ostrich-06.png?v=1796318551&width=1400', 1792, 2240, 'Pink ostrich vanity case on a travertine plinth'),
    'dp-gal-ostrich-07.png': (SHOPIFY_FILES + 'dp-gal-ostrich-07.png?v=1796318551&width=1400', 1792, 2240, 'A seated woman holding the green ostrich vanity case on her lap'),
    'dp-gal-ostrich-08.png': (SHOPIFY_FILES + 'dp-gal-ostrich-08.png?v=1796318551&width=1400', 1792, 2240, 'Green ostrich vanity case on a travertine plinth'),
    'dp-gal-ostrich-09.png': (SHOPIFY_FILES + 'dp-gal-ostrich-09.png?v=1796318551&width=1400', 1792, 2240, 'Light blue ostrich vanity case on a travertine plinth'),
    'dp-gal-ostrich-10.png': (SHOPIFY_FILES + 'dp-gal-ostrich-10.png?v=1796318551&width=1400', 1792, 2240, 'Green ostrich bowling bag on a travertine plinth'),
    'dp-gal-ostrich-11.png': (SHOPIFY_FILES + 'dp-gal-ostrich-11.png?v=1796318551&width=1400', 1792, 2240, 'A man holding a black ostrich wallet'),
    'dp-gal-ostrich-12.png': (SHOPIFY_FILES + 'dp-gal-ostrich-12.png?v=1796318551&width=1400', 1792, 2240, 'Black ostrich bifold wallet'),
    'dp-leather-cowhide.png': (SHOPIFY_FILES + 'dp-leather-cowhide.png?v=1796318551&width=1800', 2048, 1360, 'Cognac pebbled cowhide, close up'),
    # the site background: the founder's dark garden photo, cut wide for screens and tall for phones
    'dp-garden-desktop.jpg': (SHOPIFY_FILES + 'dp-garden-desktop.jpg?v=1796332735&width=1920', 1896, 1266, 'Dark garden of monstera, palms and purple bromeliads (site background)'),
    'dp-garden-mobile.jpg': (SHOPIFY_FILES + 'dp-garden-mobile.jpg?v=1796332735&width=1000', 948, 2307, 'Dark garden, portrait (site background on phones)'),
    'dp-garden-day-desktop.jpg': (SHOPIFY_FILES + 'dp-garden-day-desktop.jpg?v=1796334900&width=1920', 1890, 1251, 'Garden in daylight (site background, day mode)'),
    'dp-garden-day-mobile.jpg': (SHOPIFY_FILES + 'dp-garden-day-mobile.jpg?v=1796334900&width=1000', 945, 2277, 'Garden in daylight, portrait (day mode on phones)'),
    # by day the garden is a softened copy, so dark type over it reads
    'dp-garden-day-soft-desktop.jpg': (SHOPIFY_FILES + 'dp-garden-day-soft-desktop.jpg?v=1796381805&width=1920', 1890, 1251, 'Garden in daylight, softly out of focus (site background, day mode)'),
    'dp-garden-day-soft-mobile.jpg': (SHOPIFY_FILES + 'dp-garden-day-soft-mobile.jpg?v=1796381804&width=1000', 945, 2277, 'Garden in daylight, softly out of focus, portrait (day mode on phones)'),
    # the founder's photo of three bags: the "bags" tile and the bags category
    'dp-cat-bags-tile.jpg': (SHOPIFY_FILES + 'dp-cat-bags-tile.jpg?v=1796381040&width=900', 1200, 900, 'Three bags on a dark pedestal: a grey ostrich-texture vanity case, a pink round lizard-texture bag and a black croc-texture bag'),
    'dp-leaf-mon-a-day.png': (SHOPIFY_FILES + 'dp-leaf-mon-a-day.png?v=1796334900&width=600', 480, 450, 'Leaf in front of the page (day)'),
    'dp-leaf-mon-a-night.png': (SHOPIFY_FILES + 'dp-leaf-mon-a-night.png?v=1796334900&width=600', 480, 450, 'Leaf in front of the page (night)'),
    'dp-leaf-mon-b-day.png': (SHOPIFY_FILES + 'dp-leaf-mon-b-day.png?v=1796334900&width=600', 520, 500, 'Leaf in front of the page (day)'),
    'dp-leaf-mon-b-night.png': (SHOPIFY_FILES + 'dp-leaf-mon-b-night.png?v=1796334900&width=600', 520, 500, 'Leaf in front of the page (night)'),
    'dp-leaf-mon-c-day.png': (SHOPIFY_FILES + 'dp-leaf-mon-c-day.png?v=1796334900&width=600', 344, 382, 'Leaf in front of the page (day)'),
    'dp-leaf-mon-c-night.png': (SHOPIFY_FILES + 'dp-leaf-mon-c-night.png?v=1796334900&width=600', 344, 382, 'Leaf in front of the page (night)'),
    'dp-leaf-plant-day.png': (SHOPIFY_FILES + 'dp-leaf-plant-day.png?v=1796334900&width=600', 586, 468, 'Leaf in front of the page (day)'),
    'dp-leaf-plant-night.png': (SHOPIFY_FILES + 'dp-leaf-plant-night.png?v=1796334900&width=600', 586, 468, 'Leaf in front of the page (night)'),
    'dp-leaf-broad-day.png': (SHOPIFY_FILES + 'dp-leaf-broad-day.png?v=1796334900&width=600', 250, 322, 'Leaf in front of the page (day)'),
    'dp-leaf-broad-night.png': (SHOPIFY_FILES + 'dp-leaf-broad-night.png?v=1796334900&width=600', 250, 322, 'Leaf in front of the page (night)'),
    'dp-leaf-long-day.png': (SHOPIFY_FILES + 'dp-leaf-long-day.png?v=1796334900&width=600', 304, 180, 'Leaf in front of the page (day)'),
    'dp-leaf-long-night.png': (SHOPIFY_FILES + 'dp-leaf-long-night.png?v=1796334900&width=600', 304, 180, 'Leaf in front of the page (night)'),
}

# ----------------------------------------------------------------------------- pages / blog
PAGES = [
    {'handle': 'despre', 'title': 'About', 'template_suffix': 'about', 'content': ''},
    {'handle': 'contact', 'title': 'Contact', 'template_suffix': 'contact', 'content': ''},
    {'handle': 'intrebari-frecvente', 'title': 'FAQ', 'template_suffix': 'faq', 'content': ''},
    {'handle': 'ghid', 'title': 'Guide', 'template_suffix': 'guide', 'content': ''},
    {'handle': 'retragere', 'title': 'Right of withdrawal', 'template_suffix': 'withdrawal', 'content': ''},
]

BLOG = {
    'handle': 'jurnal', 'title': 'Journal',
    'articles': [{
        'handle': 'lzrd-collection-prima-capsula',
        'title': 'LZRD Collection, the first don piton capsule',
        'author': 'don piton',
        'published_at': '2026-11-27T12:00:00+02:00',
        'tags': ['LZRD Collection'],
        'image': {'src': IMG + 'aaf36aa2-7b20-4a13-b5f9-fb0c5e93b3ea.png', 'alt': 'LZRD Collection', 'w': IMG_W, 'h': IMG_H},
        'excerpt': '',
        'content': '<p>On 27.11.2026 we launched the LZRD Collection, the first don piton capsule. #LZRDCollection</p>'
                   '<p>The capsule starts from lizard leather. The first pieces are the LZRD card holders, in six colours: '
                   'blue, purple, green, burgundy, red and black.</p>',
    }],
}

POLICIES = [
    ('privacy_policy', 'privacy-policy', 'Privacy policy'),
    ('refund_policy', 'refund-policy', 'Refund policy'),
    ('terms_of_service', 'terms-of-service', 'Terms of service'),
    ('shipping_policy', 'shipping-policy', 'Shipping policy'),
]
POLICY_BODY = ('<p>The text of this policy is being prepared and will be published when the store opens.</p>'
               '<p><em>Design preview, placeholder content.</em></p>')

SHOP = {
    'name': 'don piton',
    'email': 'contact@donpiton.ro',   # sample address for the preview, not confirmed by the owner
    'description': 'rare by nature. scarce by design.',
    'currency': 'EUR',   # the founder chose euro (4 Dec); the store itself is still in RON until switched
    'money_format': '{{amount_no_decimals_with_comma_separator}}€',
    'money_with_currency_format': '{{amount_no_decimals_with_comma_separator}}€ EUR',
    'locale': 'en',
    'enabled_payment_types': ['visa', 'master', 'apple_pay', 'google_pay'],
    'domain': 'donpiton.ro',
    'password_message': '',
}

# ----------------------------------------------------------------------------- preview-only injections
# Merged into the theme's JSON templates / settings at render time only (theme files untouched).

LOOKS = []  # the runway's looks come back with the pieces for them


def runway_blocks():
    blocks = {}
    for bid, pieces in LOOKS:
        s = {}
        for i, (h, x, y) in enumerate(pieces, 1):
            s['product_%d' % i] = h
            s['pin_x_%d' % i] = x
            s['pin_y_%d' % i] = y
        blocks[bid] = {'settings': s}
    return blocks


TEMPLATE_OVERRIDES = {
    'templates/collection.runway.json': {'sections': {'runway': {'blocks': runway_blocks()}}},
    'templates/page.about.json': {'sections': {'main': {
        'settings': {'hero_video': 'preview://boutique'},
        'blocks': {'b2': {'settings': {'image': 'preview://campaign_2', 'ai_caption': ''}}},
    }}},
    'templates/404.json': {'sections': {'main': {'settings': {
        'runway_url': '/collections/runway', 'vault_url': '/collections/vault', 'bestsellers': 'lzrd-collection'}}}},
    'templates/search.json': {'sections': {'main': {'settings': {
        'runway_url': '/collections/runway', 'vault_url': '/collections/vault'}}}},
}

SETTINGS_OVERRIDES = {
    'cart_runway_collection': 'runway',
    'cart_vault_collection': 'vault',
}

# preview:// references used above
PREVIEW_MEDIA = {
    'boutique': film('boutique', 'Boutique don piton (film generat cu AI)'),
    'monogram': film('monogram', 'Monograma dp (film generat cu AI)'),
    'bags_pedestal': film('bags_pedestal', 'Bags on a plinth (AI-generated film)'),
    'campaign_1': img('aaf36aa2-7b20-4a13-b5f9-fb0c5e93b3ea.png', 'LZRD Collection'),
    'campaign_2': img('9e10ce0d-c6c4-4c3a-b6a7-1cd83e7d8836.jpg', 'LZRD Collection, the first capsule'),
}

SEARCH_TERMS = 'leather'

# Shopify's rich-text editor stores block elements on separate lines
for _p in PRODUCTS:
    _p['description'] = _p['description'].replace('</p><p>', '</p>\n<p>')
for _a in BLOG['articles']:
    _a['content'] = _a['content'].replace('</p><p>', '</p>\n<p>')
