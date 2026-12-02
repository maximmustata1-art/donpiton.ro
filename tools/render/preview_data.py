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


UNCONFIRMED = 'Material de confirmat'

# ----------------------------------------------------------------------------- products
# variant: (option values, sku, media index or None)

PRODUCTS = [
    {
        'handle': 'port-card-lzrd',
        'title': 'Port-card LZRD',
        'type': 'Port-card',
        'price': 79000,
        'created_at': '2026-11-27T10:00:00+02:00',
        'tags': ['LZRD Collection', 'accesorii'],
        'description': '<p>Port-card din LZRD Collection, prima capsulă don piton. Disponibil în șase culori.</p>'
                       '<p>Materialul, dimensiunile și detaliile de finisaj sunt în curs de confirmare.</p>',
        'options': ['Culoare'],
        'media': [
            img('dfe56057-9170-4f83-9374-42f79fb611e8.png', 'Port-card LZRD — toate culorile'),
            img('69754578-0f21-4449-8bc6-43c087429caa.png', 'Port-card LZRD albastru'),
            img('3b503931-c86a-4a20-8451-eebb06cb8c2f.png', 'Port-card LZRD mov'),
            img('de8af681-7d0d-486d-a3a4-592e1ec3ebc0.png', 'Port-card LZRD verde'),
            img('6fc0bc9e-2353-4956-b63b-45eb380a5616.png', 'Port-card LZRD burgund'),
            img('d464bf91-8960-4b1a-a047-78abfe07280f.png', 'Port-card LZRD roșu'),
            img('b43878fc-1641-4ac2-a18c-71e6195e463d.png', 'Port-card LZRD roșu, detaliu'),
            img('3f4aa9d1-793a-4084-a67e-788a504d4e70.jpg', 'Port-card LZRD negru'),
            img('4f26947f-9fb3-46ff-82ca-12c58201eed6.jpg', 'Port-card LZRD roșu și negru'),
            film('cardholder_hands', 'Port-card LZRD roșu, în mână (film generat cu AI)'),
            film('cardholder_red', 'Port-card LZRD roșu (film generat cu AI)'),
        ],
        'variants': [
            (['Albastru'], 'DP-PC-LZRD-ALB', 1),
            (['Mov'], 'DP-PC-LZRD-MOV', 2),
            (['Verde'], 'DP-PC-LZRD-VER', 3),
            (['Burgund'], 'DP-PC-LZRD-BUR', 4),
            (['Roșu'], 'DP-PC-LZRD-ROS', 5),
            (['Negru'], 'DP-PC-LZRD-NEG', 7),
        ],
        'metafields': {'leather_type': UNCONFIRMED, 'genuine_exotic': False},
    },
    {
        'handle': 'portofel-bifold',
        'title': 'Portofel bifold',
        'type': 'Portofel',
        'price': 129000,
        'created_at': '2026-11-26T10:00:00+02:00',
        'tags': ['accesorii'],
        'description': '<p>Portofel bifold, maro.</p><p>Materialul, dimensiunile și detaliile de finisaj sunt în curs de confirmare.</p>',
        'options': [],
        'media': [img('80c1dade-2aa9-424d-8f84-2771e1211d7b.png', 'Portofel bifold maro')],
        'variants': [([], 'DP-PF-BIF', 0)],
        'metafields': {'leather_type': UNCONFIRMED, 'genuine_exotic': False},
    },
    {
        'handle': 'geanta-bowling',
        'title': 'Geantă bowling',
        'type': 'Geantă',
        'price': 490000,
        'created_at': '2026-11-25T10:00:00+02:00',
        'tags': ['genți'],
        'description': '<p>Geantă bowling, în patru culori.</p><p>Materialul, dimensiunile și detaliile de finisaj sunt în curs de confirmare.</p>',
        'options': ['Culoare'],
        'media': [
            img('58d53bc9-d264-491e-8359-d0cc35689ead.jpg', 'Geantă bowling — patru culori'),
            img('411197ef-3424-4ef6-aa8b-4c48b9d11813.jpg', 'Geantă bowling'),
            img('2bf95227-a75a-4502-8aeb-4b4529a2936d.png', 'Geantă bowling gri'),
            img('fd73de3a-3da3-450e-8d7e-30b32aa77b8f.png', 'Geantă bowling neagră, din profil'),
            img('416cafc9-20cf-49d1-b670-b28bba36af55.png', 'Geantă bowling neagră cu mânere gri'),
        ],
        'variants': [
            (['Gri'], 'DP-GB-GRI', 2),
            (['Verde'], 'DP-GB-VER', 0),
            (['Burgund'], 'DP-GB-BUR', 0),
            (['Negru'], 'DP-GB-NEG', 3),
        ],
        'metafields': {'leather_type': UNCONFIRMED, 'genuine_exotic': False},
    },
    {
        'handle': 'geanta-tote',
        'title': 'Geantă tote',
        'type': 'Geantă',
        'price': 390000,
        'created_at': '2026-11-24T10:00:00+02:00',
        'tags': ['genți'],
        'description': '<p>Geantă tote, în patru culori.</p><p>Materialul, dimensiunile și detaliile de finisaj sunt în curs de confirmare.</p>',
        'options': ['Culoare'],
        'media': [
            img('8609d15c-1c50-400d-a7b0-4e58ebfd0c5e.jpg', 'Geantă tote — patru culori'),
            img('78b490b3-358c-4e85-b08c-f955be8814c0.jpg', 'Geantă tote'),
            img('a0a7359d-b4f3-4ee9-9097-d3a213b2327b.png', 'Geantă tote albastră'),
            img('4b26f16d-6478-4bb3-9e37-52f2af8045db.png', 'Geantă tote mov'),
            img('de1522af-8210-425a-a27d-07481387bc1a.png', 'Geantă tote galbenă'),
            img('a56053b9-86fa-46fd-a6ea-65c4bed45111.png', 'Geantă tote portocalie'),
        ],
        'variants': [
            (['Albastru'], 'DP-GT-ALB', 2),
            (['Mov'], 'DP-GT-MOV', 3),
            (['Galben'], 'DP-GT-GAL', 4),
            (['Portocaliu'], 'DP-GT-POR', 5),
        ],
        'metafields': {'leather_type': UNCONFIRMED, 'genuine_exotic': False},
    },
    {
        'handle': 'geanta-rotunda',
        'title': 'Geantă rotundă',
        'type': 'Geantă',
        'price': 290000,
        'created_at': '2026-11-23T10:00:00+02:00',
        'tags': ['genți'],
        'description': '<p>Geantă rotundă, în trei culori. Piele bovină presată, cu model de struț sau de crocodil.</p>'
                       '<p>Dimensiunile și detaliile de finisaj sunt în curs de confirmare.</p>',
        'options': ['Culoare'],
        'media': [
            img('8a14b697-8200-4e2f-97b1-ef65ce0d49e5.jpg', 'Geantă rotundă'),
            img('9e0d541f-cf8c-49bf-8734-7de6236a5bd9.jpg', 'Geantă rotundă'),
            img('98b01500-352f-4c0f-b396-491f20ef7485.jpg', 'Geantă rotundă'),
        ],
        # which photo shows which colour is not known -> variants are not tied to an image
        'variants': [(['Maro'], 'DP-GR-MAR', None), (['Albastru'], 'DP-GR-ALB', None), (['Roz'], 'DP-GR-ROZ', None)],
        'metafields': {'leather_type': 'Piele bovină presată, model struț / croco', 'genuine_exotic': False},
    },
    {
        'handle': 'curea-de-ceas',
        'title': 'Curea de ceas',
        'type': 'Curea de ceas',
        'price': 59000,
        'created_at': '2026-11-22T10:00:00+02:00',
        'tags': ['accesorii', 'curele'],
        'description': '<p>Curea de ceas, în șase culori.</p><p>Materialul, lățimea și tipul de prindere sunt în curs de confirmare.</p>',
        'options': ['Culoare'],
        'media': [
            img('2625a18c-ff9e-4dbd-bf09-f9f8ae0335e5.png', 'Curea de ceas verde'),
            img('5f44c218-2078-4499-980f-9a786f5ca6b2.png', 'Curea de ceas neagră'),
            img('66c51025-00a9-4a05-9813-66669756afb4.png', 'Curea de ceas gri'),
            img('df930dbd-4fcc-42ef-a026-93d9ebf34d36.png', 'Curea de ceas maro'),
            img('e17a19a1-cd2f-4f9a-9b3e-69092d5a21e7.png', 'Curea de ceas verde petrol'),
            img('33384c78-e293-467e-9853-ab881f336818.png', 'Curea de ceas mov'),
        ],
        'variants': [
            (['Verde'], 'DP-CC-VER', 0), (['Negru'], 'DP-CC-NEG', 1), (['Gri'], 'DP-CC-GRI', 2),
            (['Maro'], 'DP-CC-MAR', 3), (['Verde petrol'], 'DP-CC-PET', 4), (['Mov'], 'DP-CC-MOV', 5),
        ],
        'metafields': {'leather_type': UNCONFIRMED, 'genuine_exotic': False},
    },
    {
        'handle': 'jacheta-piele-piton',
        'title': 'Jachetă din piele de piton',
        'type': 'Jachetă',
        'price': 690000,
        'created_at': '2026-11-21T10:00:00+02:00',
        'tags': ['runway'],
        'description': '<p>Jachetă verde petrol.</p><p>Materialul, mărimile și croiul sunt în curs de confirmare. Fotografiile vor fi adăugate.</p>',
        'options': ['Culoare'],
        'media': [film('spare_jacket', 'Jachetă verde petrol (film generat cu AI)')],
        'variants': [(['Verde petrol'], 'DP-JK-PIT-PET', None)],
        'metafields': {'leather_type': UNCONFIRMED, 'genuine_exotic': False},
    },
]

ALL = [p['handle'] for p in PRODUCTS]
BAGS = ['geanta-bowling', 'geanta-tote', 'geanta-rotunda']
ACCESSORIES = ['port-card-lzrd', 'portofel-bifold', 'curea-de-ceas']

COLLECTIONS = [
    {'handle': 'runway', 'title': 'Runway', 'template_suffix': 'runway',
     'description': '<p>Look-uri complete, de la cap la picioare.</p>',
     'products': ['jacheta-piele-piton', 'curea-de-ceas', 'port-card-lzrd']},
    {'handle': 'vault', 'title': 'The Vault', 'template_suffix': 'vault',
     'description': '<p>Genți și accesorii, cu materialul real scris pe fiecare piesă.</p>',
     'products': BAGS + ACCESSORIES},
    {'handle': 'lzrd-collection', 'title': 'LZRD Collection',
     'description': '<p>Prima capsulă don piton. #LZRDCollection</p>',
     'products': ['port-card-lzrd', 'portofel-bifold']},
    # leather pages (sample assignment for the preview only; the real store holds genuine skins
    # on croc / ostrich / lzrd / python and embossed cowhide on its own page)
    {'handle': 'croc', 'title': 'Croc', 'template_suffix': 'croc',
     'description': '<p>Solzi mari, pătrați, așezați în rânduri. Piese de colecție.</p>', 'products': ['geanta-bowling', 'geanta-tote']},
    {'handle': 'ostrich', 'title': 'Struț', 'template_suffix': 'ostrich',
     'description': '<p>Recunoscută după punctele în relief lăsate de pene.</p>', 'products': ['geanta-rotunda']},
    {'handle': 'lzrd', 'title': 'LZRD', 'template_suffix': 'lzrd',
     'description': '<p>Solzi mici, fini, ca niște mărgele. Capsula LZRD.</p>', 'products': ['port-card-lzrd', 'curea-de-ceas']},
    {'handle': 'python', 'title': 'Piton', 'template_suffix': 'python',
     'description': '<p>Pielea care a dat numele casei.</p>', 'products': ['jacheta-piele-piton', 'portofel-bifold']},
    {'handle': 'embossed', 'title': 'Presat', 'template_suffix': 'embossed',
     'description': '', 'products': ['geanta-rotunda']},
    {'handle': 'genti', 'title': 'Genți', 'description': '', 'products': BAGS},
    {'handle': 'portofele', 'title': 'Portofele', 'description': '', 'products': ['portofel-bifold', 'port-card-lzrd']},
    {'handle': 'curele', 'title': 'Curele', 'description': '', 'products': ['curea-de-ceas']},
    {'handle': 'accesorii', 'title': 'Accesorii', 'description': '', 'products': ACCESSORIES},
    {'handle': 'all', 'title': 'Toate piesele', 'description': '', 'products': ALL},
]

# list-collections page shows these (Shopify lists every published collection; 'all' is virtual)
LISTED_COLLECTIONS = ['croc', 'ostrich', 'lzrd', 'python', 'embossed', 'runway', 'vault', 'lzrd-collection', 'genti', 'portofele', 'curele', 'accesorii']

# ----------------------------------------------------------------------------- menus
LINKLISTS = {
    'donpiton-main': ('don piton main', [
        ('Croc', '/collections/croc'),
        ('Ostrich', '/collections/ostrich'),
        ('LZRD', '/collections/lzrd'),
        ('Python', '/collections/python'),
        ('Embossed', '/collections/embossed'),
        ('Runway', '/collections/runway'),
        ('The Vault', '/collections/vault'),
        ('Despre', '/pages/despre'),
    ]),
    'main-menu': ('Meniu principal', [
        ('Runway', '/collections/runway'),
        ('The Vault', '/collections/vault'),
        ('LZRD Collection', '/collections/lzrd-collection'),
        ('Despre', '/pages/despre'),
        ('Jurnal', '/blogs/jurnal'),
        ('Contact', '/pages/contact'),
    ]),
    'footer': ('Informații', [
        ('Despre', '/pages/despre'),
        ('Ghidul pieselor', '/pages/ghid'),
        ('Întrebări frecvente', '/pages/intrebari-frecvente'),
        ('Contact', '/pages/contact'),
        ('Jurnal', '/blogs/jurnal'),
    ]),
}

# ----------------------------------------------------------------------------- pages / blog
PAGES = [
    {'handle': 'despre', 'title': 'Despre', 'template_suffix': 'about', 'content': ''},
    {'handle': 'contact', 'title': 'Contact', 'template_suffix': 'contact', 'content': ''},
    {'handle': 'intrebari-frecvente', 'title': 'Întrebări frecvente', 'template_suffix': 'faq', 'content': ''},
    {'handle': 'ghid', 'title': 'Ghid', 'template_suffix': 'guide', 'content': ''},
    {'handle': 'retragere', 'title': 'Retragere din contract', 'template_suffix': 'withdrawal', 'content': ''},
]

BLOG = {
    'handle': 'jurnal', 'title': 'Jurnal',
    'articles': [{
        'handle': 'lzrd-collection-prima-capsula',
        'title': 'LZRD Collection, prima capsulă don piton',
        'author': 'don piton',
        'published_at': '2026-11-27T12:00:00+02:00',
        'tags': ['LZRD Collection'],
        'image': {'src': IMG + 'aaf36aa2-7b20-4a13-b5f9-fb0c5e93b3ea.png', 'alt': 'LZRD Collection', 'w': IMG_W, 'h': IMG_H},
        'excerpt': '',
        'content': '<p>Pe 27.11.2026 am lansat LZRD Collection, prima capsulă don piton. #LZRDCollection</p>'
                   '<p>Capsula pornește de la pielea de șopârlă. Primele piese sunt port-cardurile LZRD, în șase culori: '
                   'albastru, mov, verde, burgund, roșu și negru.</p>',
    }],
}

POLICIES = [
    ('privacy_policy', 'privacy-policy', 'Politica de confidențialitate'),
    ('refund_policy', 'refund-policy', 'Politica de rambursare'),
    ('terms_of_service', 'terms-of-service', 'Termenii serviciului'),
    ('shipping_policy', 'shipping-policy', 'Politica de livrare'),
]
POLICY_BODY = ('<p>Textul acestei politici este în pregătire și va fi publicat la deschiderea magazinului.</p>'
               '<p><em>Previzualizare de design — conținut provizoriu.</em></p>')

SHOP = {
    'name': 'don piton',
    'email': 'contact@donpiton.ro',   # sample address for the preview, not confirmed by the owner
    'description': 'rare by nature. scarce by design.',
    'currency': 'RON',
    'money_format': '{{amount_no_decimals_with_comma_separator}} lei',
    'money_with_currency_format': '{{amount_no_decimals_with_comma_separator}} RON',
    'locale': 'ro',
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
    'bags_pedestal': film('bags_pedestal', 'Genți pe piedestal (film generat cu AI)'),
    'campaign_1': img('aaf36aa2-7b20-4a13-b5f9-fb0c5e93b3ea.png', 'LZRD Collection'),
    'campaign_2': img('9e10ce0d-c6c4-4c3a-b6a7-1cd83e7d8836.jpg', 'LZRD Collection, prima capsulă'),
}

SEARCH_TERMS = 'piele'

# Shopify's rich-text editor stores block elements on separate lines
for _p in PRODUCTS:
    _p['description'] = _p['description'].replace('</p><p>', '</p>\n<p>')
for _a in BLOG['articles']:
    _a['content'] = _a['content'].replace('</p><p>', '</p>\n<p>')
