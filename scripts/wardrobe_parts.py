"""The garments the Wardrobe uses, for scripts/make_wardrobe_models.py: which MakeHuman asset each
3D piece comes from, and which of the asset's pieces (a "suit" is a top and trousers in one mesh).

Each row is (part id, asset key, pick). pick is ('all',), ('above', y), ('below', y),
('between', lo, hi) or ('sleeveless', y): above y with the sleeves cut off, with y as a fraction of
the body's height. ui/wardrobe-items.js names these
part ids. Assets are CC0 or CC-BY; scripts/make_wardrobe_models.py writes the credits.
"""
ALL = ('all',)
TOP = ('above', 0.5)
LOW = ('below', 0.5)


def register(parts):
    parts(
        # Always worn underneath (ui/wardrobe.js BASE): never an undressed figure.
        ('base-top', 'mindfront_tank_top_01', ALL),
        ('base-bottom', 'elvs_male_swim_shorts1', ALL),
        # Hair
        ('hair-short01', 'short01', ALL), ('hair-short02', 'short02', ALL), ('hair-short03', 'short03', ALL), ('hair-short04', 'short04', ALL),
        ('hair-ponytail', 'ponytail01', ALL), ('hair-bob01', 'bob01', ALL), ('hair-bob02', 'bob02', ALL), ('hair-braid', 'braid01', ALL),
        ('hair-long', 'long01', ALL), ('hair-afro', 'afro01', ALL),
        ('hair-messy', 'cortu_short_messy_hair', ALL), ('hair-crop', 'culturalibre_hair_14', ALL),
        ('hair-swept-long', 'elvs_grump_hair', ALL), ('hair-cornrows', 'elvs_braided_rows', ALL), ('hair-afro-puff', 'elvs_micky_afro', ALL),
        ('hair-top-bun', 'rehmanpolanski_hair_bun_brown', ALL),
        ('hair-wavy-bob', 'elvs_wavy_bob', ALL), ('hair-curled-bob', 'toigo_curled_under_bob', ALL), ('hair-blunt-bob', 'toigo_blunt_bob', ALL),
        ('hair-long-straight', 'elvs_hazel_hair', ALL),
        # Tops
        ('tee-crew', 'elvs_crude_t-shirt_male', ALL), ('tee-fitted', 'joepal_crude_t-shirt_female', ALL), ('tee-tucked', 'toigo_basic_tucked_t-shirt', ALL),
        ('tee-camo', 'drednicolson_short-tail_camo_tee', ALL), ('polo', 'namuhekam_male_polo_shirt', ALL),
        ('tank-vest', 'elvs_male_tankshirt1', ALL), ('tank-rib', 'mindfront_tank_top_01', ALL), ('tank-fitted', 'elvs_lara_tank1', ALL),
        ('muscle-tee', 'elvs_male_muscle_shirt1', ALL), ('cami', 'punkduck_spaghetti_strap_tank_top', ALL), ('vneck-cami', 'punkduck_v_neck_top', ALL),
        ('crop-sleeveless', 'punkduck_sleeveless_crop_top', ALL), ('crop-highneck', 'punkduck_high_neck_crop_top', ALL), ('tube-top', 'punkduck_tube_top', ALL),
        ('crop-tee', 'female_sportsuit01', TOP), ('camisole-print', 'toigo_camisole_top', ALL), ('keyhole-tank', 'toigo_keyhole_tank_top', ALL),
        ('shirt-button', 'elvs_male_shirt_untucked_bd1', ALL), ('shirt-check', 'male_casualsuit03', TOP),
        ('shirt-stripe-crop', 'ews_striped_shirt', ALL), ('blouse-lace', 'punkduck_lace_up_blouse', ALL), ('blouse-office', 'female_elegantsuit01', TOP),
        ('top-offshoulder', 'punkduck_off-shoulder_long-sleeve_top', ALL), ('top-retro', 'punkduck_retro_top', ALL),
        ('sweater-knit', 'mindfront_knitted_sweater_01', ALL), ('sweater-cable', 'toigo_fisherman_sweater', ALL),
        # Worn over the top
        ('hoodie-zip', 'elvs_hooded_sweat_jacket1', ALL), ('puffer', 'male_casualsuit05', TOP), ('suit-jacket', 'male_elegantsuit01', TOP),
        ('blazer-navy', 'toigo_male_suit_3', TOP), ('blazer-black', 'toigo_female_suit', TOP), ('blazer-fitted', 'toigo_female_suit_2', TOP),
        ('dinner-jacket', 'toigo_suit_with_dinner_jacket', TOP), ('coat-long', 'mindfront_cardigan_long_open_front', ALL),
        # Bottoms
        ('cargo', 'cortu_cargo_pants', ALL), ('jeans-classic', 'punkduck_male_classic_jeans', ALL), ('jeans-straight', 'elvs_jeans_straight_leg', ALL),
        ('jeans-bootcut', 'elvs_jeans_bootcut', ALL), ('jeans-skinny', 'punkduck_female_tight_jeans', ALL), ('jeans-light', 'male_casualsuit02', LOW),
        ('trousers-dark', 'elvs_male_trouser', ALL), ('trousers-worn', 'mindfront_male_trousers_1', ALL), ('trousers-patched', 'mindfront_female_trousers_1', ALL),
        ('suit-trousers', 'male_elegantsuit01', LOW), ('suit-trousers-fitted', 'toigo_female_suit_2', LOW), ('leggings', 'female_sportsuit01', LOW),
        ('shorts-denim', 'cortu_jeans_shorts', ALL), ('shorts-denim-cut', 'punkduck_female_short_jeans', ALL), ('shorts-chain', 'elvs_male_trouser_short_1', ALL),
        ('shorts-swim', 'elvs_male_swim_shorts1', ALL),
        ('skirt-denim', 'punkduck_jeans_skirt', ALL), ('skirt-denim-short', 'scsouza_mini_denin_skirt', ALL), ('skirt-mini', 'punkduck_black_mini_skirt', ALL),
        ('skirt-pencil', 'elvs_pencil_skirt', ALL), ('skirt-plaid', 'elvs_pleated_plaid_mini_skirt', ALL), ('skirt-midi', 'elvs_gored_midi_skirt', ALL),
        ('skirt-suit', 'toigo_female_suit', LOW),
        # Shoes
        ('sneakers-hi', 'culturalibre_sneakers', ALL), ('runners', 'punkduck_running_shoes_01', ALL), ('sneakers-court', 'punkduck_tennis_shoes', ALL),
        ('slip-ons', 'punkduck_comfortable_sneakers', ALL), ('trainers-white', 'shoes05', ALL), ('trainers-blue', 'shoes06', ALL),
        ('loafers', 'shoes01', ALL), ('derbies', 'shoes04', ALL), ('oxfords', 'mindfront_shoes_oxford_male', ALL), ('monk-straps', 'mindfront_shoes_monk_strap_male', ALL),
        ('boots-ankle', 'toigo_ankle_boots_male', ALL), ('boots-ankle-heel', 'toigo_ankle_boots_female', ALL), ('boots-biker', 'mindfront_shoes_biker_boots_male', ALL),
        ('boots-biker-f', 'mindfront_shoes_biker_boots_female', ALL), ('boots-work', 'culturalibre_male_boots', ALL), ('boots-knee', 'punkduck_female_knee_boots', ALL),
        ('heels-booties', 'toigo_stiletto_booties', ALL), ('flip-flops', 'elvs_male_flip_flop_sandals1', ALL), ('sandals', 'dressupdoc_sandals1', ALL),
        # Headwear
        ('cap-patrol', 'mindfront_patrol_cap', ALL), ('cap-flat', 'elvs_male_flat_cap1', ALL), ('beanie-slouch', 'elvs_slouchy_beanie1', ALL),
        ('beanie-knit', 'mindfront_knitted_hat_01', ALL), ('hat-bucket', 'mindfront_fishing_hat_01', ALL), ('hat-trilby', 'elvs_male_trilby_hat', ALL),
        ('hat-fedora', 'fedora01', ALL), ('hat-bowler', 'culturalibre_cl_bowler_hat', ALL), ('visor', 'punkduck_sun_visor_sports_visor', ALL),
        # Glasses and gloves
        ('shades-aviator', 'elvs_ladies_sunglass1', ALL), ('shades-sport', 'punkduck_sport-sunglasses', ALL), ('glasses-rimless', 'kwnet_at_optical_glasses', ALL),
        ('shades-round', 'punkduck_glasses_modern_form', ALL), ('glasses-square', 'frankyaye_glasses_library_male', ALL), ('glasses-round', 'toigo_round_glasses_leopard', ALL),
        ('gloves', 'toigo_gloves_short', ALL),
        # Wardrobe V4: swimwear (one two-piece asset, cut into its halves) and a gilet: the casual
        # jacket with its sleeves cut off (the triangles that belong to the arm bones).
        ('bikini-top', 'mindfront_bikini_01', ('above', 0.6)), ('bikini-bottom', 'mindfront_bikini_01', ('between', 0.4, 0.6)),
        ('gilet', 'male_casualsuit05', ('sleeveless', 0.5)),
    )
