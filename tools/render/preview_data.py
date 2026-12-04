"""Preview data for the static render of the Don Piton theme.

Only the owner's real media (public Higgsfield URLs) is used. Prices are sample prices,
materials are NOT confirmed: donpiton.leather_type = "Material de confirmat" (except the round
bag, which the owner confirmed is embossed cowhide) and donpiton.genuine_exotic = false everywhere.
Everything here is preview data — nothing in the theme depends on it.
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

# ----------------------------------------------------------------------------- products
# variant: (option values, sku, media index or None)

PRODUCTS = [
    {
        'handle': 'port-card-lzrd',
        'title': 'LZRD card holder',
        'type': 'Card holder',
        'price': 79000,
        'created_at': '2026-11-27T10:00:00+02:00',
        'tags': ['LZRD Collection', 'accesorii'],
        'description': '<p>Card holder from the LZRD Collection, the first don piton capsule. Available in six colours.</p>'
                       '<p>Material, dimensions and finishing details are still being confirmed.</p>',
        'options': ['Colour'],
        'media': [
            img('dfe56057-9170-4f83-9374-42f79fb611e8.png', 'LZRD card holder, — toate culorile'),
            img('69754578-0f21-4449-8bc6-43c087429caa.png', 'LZRD card holder, albastru'),
            img('3b503931-c86a-4a20-8451-eebb06cb8c2f.png', 'LZRD card holder, mov'),
            img('de8af681-7d0d-486d-a3a4-592e1ec3ebc0.png', 'LZRD card holder, verde'),
            img('6fc0bc9e-2353-4956-b63b-45eb380a5616.png', 'LZRD card holder, burgund'),
            img('d464bf91-8960-4b1a-a047-78abfe07280f.png', 'LZRD card holder, red'),
            img('b43878fc-1641-4ac2-a18c-71e6195e463d.png', 'LZRD card holder, red, detail'),
            img('3f4aa9d1-793a-4084-a67e-788a504d4e70.jpg', 'LZRD card holder, negru'),
            img('4f26947f-9fb3-46ff-82ca-12c58201eed6.jpg', 'LZRD card holder, red and black'),
            film('cardholder_hands', 'LZRD card holder, red, in hand (AI-generated film)'),
            film('cardholder_red', 'LZRD card holder, red (AI-generated film)'),
        ],
        'variants': [
            (['Blue'], 'DP-PC-LZRD-ALB', 1),
            (['Purple'], 'DP-PC-LZRD-MOV', 2),
            (['Green'], 'DP-PC-LZRD-VER', 3),
            (['Burgundy'], 'DP-PC-LZRD-BUR', 4),
            (['Red'], 'DP-PC-LZRD-ROS', 5),
            (['Black'], 'DP-PC-LZRD-NEG', 7),
        ],
        'metafields': {'leather_type': UNCONFIRMED, 'genuine_exotic': False},
    },
    {
        'handle': 'portofel-bifold',
        'title': 'Bifold wallet',
        'type': 'Wallet',
        'price': 129000,
        'created_at': '2026-11-26T10:00:00+02:00',
        'tags': ['accesorii'],
        'description': '<p>Bifold wallet, brown.</p><p>Material, dimensions and finishing details are still being confirmed.</p>',
        'options': [],
        'media': [img('80c1dade-2aa9-424d-8f84-2771e1211d7b.png', 'Bifold wallet, brown')],
        'variants': [([], 'DP-PF-BIF', 0)],
        'metafields': {'leather_type': UNCONFIRMED, 'genuine_exotic': False},
    },
    {
        'handle': 'geanta-bowling',
        'title': 'Bowling bag',
        'type': 'Bag',
        'price': 490000,
        'created_at': '2026-11-25T10:00:00+02:00',
        'tags': ['bags'],
        'description': '<p>Bowling bag, in four colours.</p><p>Material, dimensions and finishing details are still being confirmed.</p>',
        'options': ['Colour'],
        'media': [
            img('58d53bc9-d264-491e-8359-d0cc35689ead.jpg', 'Bowling bag, four colours'),
            img('411197ef-3424-4ef6-aa8b-4c48b9d11813.jpg', 'Bowling bag'),
            img('2bf95227-a75a-4502-8aeb-4b4529a2936d.png', 'Bowling bag, grey'),
            img('fd73de3a-3da3-450e-8d7e-30b32aa77b8f.png', 'Bowling bag, black, side view'),
            img('416cafc9-20cf-49d1-b670-b28bba36af55.png', 'Bowling bag, black with grey handles'),
        ],
        'variants': [
            (['Grey'], 'DP-GB-GRI', 2),
            (['Green'], 'DP-GB-VER', 0),
            (['Burgundy'], 'DP-GB-BUR', 0),
            (['Black'], 'DP-GB-NEG', 3),
        ],
        'metafields': {'leather_type': UNCONFIRMED, 'genuine_exotic': False},
    },
    {
        'handle': 'geanta-tote',
        'title': 'Tote bag',
        'type': 'Bag',
        'price': 390000,
        'created_at': '2026-11-24T10:00:00+02:00',
        'tags': ['bags'],
        'description': '<p>Tote bag, in four colours.</p><p>Material, dimensions and finishing details are still being confirmed.</p>',
        'options': ['Colour'],
        'media': [
            img('8609d15c-1c50-400d-a7b0-4e58ebfd0c5e.jpg', 'Tote bag, four colours'),
            img('78b490b3-358c-4e85-b08c-f955be8814c0.jpg', 'Tote bag'),
            img('a0a7359d-b4f3-4ee9-9097-d3a213b2327b.png', 'Tote bag, blue'),
            img('4b26f16d-6478-4bb3-9e37-52f2af8045db.png', 'Tote bag, purple'),
            img('de1522af-8210-425a-a27d-07481387bc1a.png', 'Tote bag, yellow'),
            img('a56053b9-86fa-46fd-a6ea-65c4bed45111.png', 'Tote bag, orange'),
        ],
        'variants': [
            (['Blue'], 'DP-GT-ALB', 2),
            (['Purple'], 'DP-GT-MOV', 3),
            (['Yellow'], 'DP-GT-GAL', 4),
            (['Orange'], 'DP-GT-POR', 5),
        ],
        'metafields': {'leather_type': UNCONFIRMED, 'genuine_exotic': False},
    },
    {
        'handle': 'geanta-rotunda',
        'title': 'Round bag',
        'type': 'Bag',
        'price': 290000,
        'created_at': '2026-11-23T10:00:00+02:00',
        'tags': ['bags'],
        'description': '<p>Round bag, in three colours. Pressed cowhide with an ostrich or crocodile pattern.</p>'
                       '<p>Dimensions and finishing details are still being confirmed.</p>',
        'options': ['Colour'],
        'media': [
            img('8a14b697-8200-4e2f-97b1-ef65ce0d49e5.jpg', 'Round bag'),
            img('9e0d541f-cf8c-49bf-8734-7de6236a5bd9.jpg', 'Round bag'),
            img('98b01500-352f-4c0f-b396-491f20ef7485.jpg', 'Round bag'),
        ],
        # which photo shows which colour is not known -> variants are not tied to an image
        'variants': [(['Brown'], 'DP-GR-MAR', None), (['Blue'], 'DP-GR-ALB', None), (['Pink'], 'DP-GR-ROZ', None)],
        'metafields': {'leather_type': 'Pressed cowhide, ostrich / croc pattern', 'genuine_exotic': False},
    },
    {
        'handle': 'curea-de-ceas',
        'title': 'Watch strap',
        'type': 'Watch strap',
        'price': 59000,
        'created_at': '2026-11-22T10:00:00+02:00',
        'tags': ['accesorii', 'curele'],
        'description': '<p>Watch strap, in six colours.</p><p>Material, width and fastening are still being confirmed.</p>',
        'options': ['Colour'],
        'media': [
            img('2625a18c-ff9e-4dbd-bf09-f9f8ae0335e5.png', 'Watch strap, green'),
            img('5f44c218-2078-4499-980f-9a786f5ca6b2.png', 'Watch strap, black'),
            img('66c51025-00a9-4a05-9813-66669756afb4.png', 'Watch strap, grey'),
            img('df930dbd-4fcc-42ef-a026-93d9ebf34d36.png', 'Watch strap, brown'),
            img('e17a19a1-cd2f-4f9a-9b3e-69092d5a21e7.png', 'Watch strap, teal'),
            img('33384c78-e293-467e-9853-ab881f336818.png', 'Watch strap, purple'),
        ],
        'variants': [
            (['Green'], 'DP-CC-VER', 0), (['Black'], 'DP-CC-NEG', 1), (['Grey'], 'DP-CC-GRI', 2),
            (['Brown'], 'DP-CC-MAR', 3), (['Teal'], 'DP-CC-PET', 4), (['Purple'], 'DP-CC-MOV', 5),
        ],
        'metafields': {'leather_type': UNCONFIRMED, 'genuine_exotic': False},
    },
    {
        'handle': 'jacheta-piele-piton',
        'title': 'Teal jacket',
        'type': 'Jacket',
        'price': 690000,
        'created_at': '2026-11-21T10:00:00+02:00',
        'tags': ['runway'],
        'description': '<p>Teal jacket.</p><p>Material, sizes and cut are still being confirmed. Photos will be added.</p>',
        'options': ['Colour'],
        'media': [film('spare_jacket', 'Teal jacket (AI-generated film)')],
        'variants': [(['Teal'], 'DP-JK-PIT-PET', None)],
        'metafields': {'leather_type': UNCONFIRMED, 'genuine_exotic': False},
    },
]

ALL = [p['handle'] for p in PRODUCTS]
BAGS = ['geanta-bowling', 'geanta-tote', 'geanta-rotunda']
ACCESSORIES = ['port-card-lzrd', 'portofel-bifold', 'curea-de-ceas']

COLLECTIONS = [
    {'handle': 'runway', 'title': 'Runway', 'template_suffix': 'runway',
     'description': '<p>Complete looks, head to toe.</p>',
     'products': ['jacheta-piele-piton', 'curea-de-ceas', 'port-card-lzrd']},
    {'handle': 'vault', 'title': 'The Vault', 'template_suffix': 'vault',
     'description': '<p>Every piece in 360°, with its real material written on it.</p>',
     'products': BAGS + ACCESSORIES},
    {'handle': 'lzrd-collection', 'title': 'LZRD Collection',
     'description': '<p>The first don piton capsule. #LZRDCollection</p>',
     'products': ['port-card-lzrd', 'portofel-bifold']},
    # leather pages (sample assignment for the preview only; the real store holds genuine skins
    # on croc / ostrich / lzrd / python and embossed cowhide on its own page)
    {'handle': 'croc', 'title': 'Croc', 'template_suffix': 'croc',
     'description': '<p>Large, square scales laid in rows. Collector pieces.</p>', 'products': ['geanta-bowling', 'geanta-tote']},
    {'handle': 'ostrich', 'title': 'Ostrich', 'template_suffix': 'ostrich',
     'description': '<p>Known by the raised dots left by the feathers.</p>', 'products': ['geanta-rotunda']},
    {'handle': 'lizard', 'title': 'Lizard', 'template_suffix': 'lzrd',
     'description': '<p>Lizard is exotic leather at its most refined: tiny, even scales set like a mosaic, with a quiet sheen that turns with the light.</p>', 'products': ['port-card-lzrd', 'curea-de-ceas']},
    {'handle': 'python', 'title': 'Python', 'template_suffix': 'python',
     'description': '<p>The skin that gave the house its name.</p>', 'products': ['jacheta-piele-piton', 'portofel-bifold']},
    {'handle': 'embossed', 'title': 'Embossed', 'template_suffix': 'embossed',
     'description': '<p>Supple cowhide pressed with the grain of an exotic skin: the allure of crocodile or ostrich in a leather made for every day.</p>', 'products': ['geanta-rotunda']},
    {'handle': 'bespoke', 'title': 'Bespoke', 'template_suffix': 'bespoke',
     'description': '<p>A bespoke piece is made for one person. You choose the skin and its colour, the size and proportions, the lining, the hardware and the initials; we guide each choice and craft the piece to order, from the first sketch to the final stitch.</p>', 'products': []},
    {'handle': 'men', 'title': 'Men', 'description': '', 'products': []},
    {'handle': 'women', 'title': 'Women', 'description': '', 'products': []},
    {'handle': 'kids', 'title': 'Kids', 'description': '', 'products': []},
    {'handle': 'jackets', 'title': 'Jackets', 'description': '', 'products': ['jacheta-piele-piton']},
    {'handle': 'bags', 'title': 'Bags', 'description': '', 'products': BAGS,
     'image': {'src': 'https://cdn.shopify.com/s/files/1/1029/3841/1352/collections/dp-cat-bags.jpg?v=1796381815', 'w': 1920, 'h': 1080,
               'alt': 'Three bags on a dark pedestal: a grey ostrich-texture vanity case, a pink round lizard-texture bag and a black croc-texture bag, with croc-texture suitcases behind'}},
    {'handle': 'wallets-phone-cases', 'title': 'Wallets & phone cases', 'description': '', 'products': ['portofel-bifold', 'port-card-lzrd']},
    {'handle': 'belts-others', 'title': 'Belts & others', 'description': '', 'products': ['curea-de-ceas']},
    {'handle': 'genti', 'title': 'Bags', 'description': '', 'products': BAGS},
    {'handle': 'portofele', 'title': 'Wallets', 'description': '', 'products': ['portofel-bifold', 'port-card-lzrd']},
    {'handle': 'curele', 'title': 'Belts', 'description': '', 'products': ['curea-de-ceas']},
    {'handle': 'accesorii', 'title': 'Accessories', 'description': '', 'products': ACCESSORIES},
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
    'currency': 'RON',
    'money_format': '{{amount_no_decimals_with_comma_separator}} lei',
    'money_with_currency_format': '{{amount_no_decimals_with_comma_separator}} RON',
    'locale': 'en',
    'enabled_payment_types': ['visa', 'master', 'apple_pay', 'google_pay'],
    'domain': 'donpiton.ro',
    'password_message': '',
}

# ----------------------------------------------------------------------------- preview-only injections
# Merged into the theme's JSON templates / settings at render time only (theme files untouched).

LOOKS = [
    # (block id, [(product handle, pin_x, pin_y)])
    ('look_1', [('jacheta-piele-piton', 50, 30), ('curea-de-ceas', 33, 52), ('port-card-lzrd', 62, 56)]),
    ('look_2', [('jacheta-piele-piton', 50, 30), ('geanta-bowling', 38, 62), ('curea-de-ceas', 66, 52)]),
    ('look_3', [('geanta-tote', 36, 58), ('port-card-lzrd', 62, 56), ('portofel-bifold', 55, 66)]),
    ('look_4', [('jacheta-piele-piton', 50, 30), ('geanta-rotunda', 64, 60), ('port-card-lzrd', 40, 56)]),
    ('look_5', [('geanta-bowling', 38, 62), ('curea-de-ceas', 33, 52), ('portofel-bifold', 60, 64)]),
    ('look_6', [('geanta-rotunda', 64, 60), ('port-card-lzrd', 40, 56), ('curea-de-ceas', 33, 52)]),
]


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
