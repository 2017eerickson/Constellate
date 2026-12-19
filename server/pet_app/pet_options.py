DEFAULTS = {
    'cat': {'fur': 'tuxedo', 'eyes': 'green'},
    'dog': {'fur': 'golden', 'eyes': 'green'},
}

CAT_FUR = {
    'orange-tabby': {'label': 'Orange tabby', 'furMain': '#E8954F', 'furLight': '#FFF1DC'},
    'tuxedo':       {'label': 'Tuxedo',       'furMain': '#2E2B3D', 'furLight': '#F4F2F8'},
    'white':        {'label': 'White',         'furMain': '#FBF9FD', 'furLight': '#E9E3F2'},
    'black':        {'label': 'Black',         'furMain': '#2E2B3D', 'furLight': '#4A4560'},
    'lilac':        {'label': 'Lilac',         'furMain': '#A68FD6', 'furLight': '#F7F2FF'},
}

DOG_FUR = {
    'golden':         {'label': 'Golden',          'furMain': '#E6B45C', 'furLight': '#FFF6E0', 'furDark': '#B9822E'},
    'chocolate':      {'label': 'Chocolate',       'furMain': '#7A4E2E', 'furLight': '#E9CFB0', 'furDark': '#4E2F1B'},
    'black-and-white': {'label': 'Black and white', 'furMain': '#2E2B3D', 'furLight': '#F4F2F8', 'furDark': '#1E1A2E'},
    'white':          {'label': 'White',            'furMain': '#FBF9FD', 'furLight': '#E9E3F2', 'furDark': '#D8CDE8'},
    'lilac':          {'label': 'Lilac',            'furMain': '#A68FD6', 'furLight': '#F7F2FF', 'furDark': '#7E66B8'},
}

FUR = {'cat': CAT_FUR, 'dog': DOG_FUR}

EYES = {
    'blue':  {'label': 'Blue',  'iris': '#4FA3E8'},
    'green': {'label': 'Green', 'iris': '#5CC36E'},
    'brown': {'label': 'Brown', 'iris': '#9A6638'},
    'gold':  {'label': 'Gold',  'iris': '#E8B840'},
}

HEAD_ACCESSORIES = {
    'striped-beanie': {'label': 'Striped beanie', 'slot': 'head'},
    'top-hat':        {'label': 'Top hat',        'slot': 'head'},
    'pilot-goggles':  {'label': 'Pilot goggles',  'slot': 'head'},
    'space-helmet':   {'label': 'Space helmet',   'slot': 'head'},
}

NECK_ACCESSORIES = {
    'checkered-bandana': {'label': 'Checkered bandana', 'slot': 'neck'},
    'tie':               {'label': 'Tie',               'slot': 'neck'},
    'star-collar':       {'label': 'Star collar',       'slot': 'neck'},
    'sweater':           {'label': 'Sweater',           'slot': 'neck'},
}

ACCESSORIES = {**HEAD_ACCESSORIES, **NECK_ACCESSORIES}

# Stardust prices. Defaults are free (not listed here).
PRICES = {
    # Cat fur (tuxedo is default/free)
    'fur:cat:orange-tabby': 50,
    'fur:cat:white': 50,
    'fur:cat:black': 50,
    'fur:cat:lilac': 50,
    # Dog fur (golden is default/free)
    'fur:dog:chocolate': 50,
    'fur:dog:black-and-white': 50,
    'fur:dog:white': 50,
    'fur:dog:lilac': 50,
    # Eyes (green is default/free)
    'eyes:blue': 50,
    'eyes:brown': 50,
    'eyes:gold': 50,
    # Head accessories
    'head:striped-beanie': 100,
    'head:top-hat': 100,
    'head:pilot-goggles': 100,
    'head:space-helmet': 100,
    # Neck accessories
    'neck:checkered-bandana': 100,
    'neck:tie': 100,
    'neck:star-collar': 100,
    'neck:sweater': 100,
}

VALID_SPECIES = {'cat', 'dog'}


def get_defaults(species):
    return DEFAULTS[species]


def is_valid_fur(species, fur_id):
    return fur_id in FUR.get(species, {})


def is_valid_eyes(eye_id):
    return eye_id in EYES


def is_valid_head_accessory(item_id):
    return item_id in HEAD_ACCESSORIES


def is_valid_neck_accessory(item_id):
    return item_id in NECK_ACCESSORIES


def is_default_item(species, item_type, item_id):
    defaults = DEFAULTS.get(species, {})
    if item_type == 'fur':
        return item_id == defaults.get('fur')
    if item_type == 'eyes':
        return item_id == defaults.get('eyes')
    return False


def get_price_key(item_type, item_id, species=None):
    if item_type == 'fur':
        return f'fur:{species}:{item_id}'
    if item_type == 'eyes':
        return f'eyes:{item_id}'
    if item_type in ('head_accessory', 'head'):
        return f'head:{item_id}'
    if item_type in ('neck_accessory', 'neck'):
        return f'neck:{item_id}'
    return None


def get_price(item_type, item_id, species=None):
    key = get_price_key(item_type, item_id, species)
    return PRICES.get(key, 0)
