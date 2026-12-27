// Our own list: common, concrete, suitable for all ages, familiar in India.
export const WORDS: readonly string[] = `
Mango Coconut Banana Onion Ginger Pepper Honey Sugar Pickle Noodles Biscuit Popcorn Chocolate Lemon Potato Pumpkin Peanut Mushroom Garlic
Kettle Spoon Plate Bottle Bucket Oven Knife Basket Lunchbox Teacup Candle Matchbox Broom Mirror Pillow Blanket Curtain Ladder Hammer
Railway Aeroplane Rickshaw Bicycle Tractor Ambulance Submarine Helicopter Rocket Truck Ferry Scooter Bridge Tunnel Airport Harbour Highway Petrol Helmet Traffic
Moon Rainbow Thunder Desert Volcano Island River Mountain Waterfall Forest Beach Glacier Cloud Earthquake Monsoon Shadow Sunrise Planet Comet Ocean
Elephant Tiger Peacock Camel Monkey Crocodile Parrot Butterfly Spider Tortoise Rabbit Dolphin Octopus Penguin Giraffe Snake Eagle Goat Mosquito
Wedding Birthday Festival Lantern Firework Balloon Garland Drum Guitar Flute Piano Trumpet Dance Theatre Circus Carnival Puppet Magician Orchestra Microphone
Cricket Football Chess Kite Carrom Badminton Wrestling Marathon Trophy Umpire Stadium Medal Swimming Archery Dice Puzzle Swing Hockey Gymnast Referee
Doctor Teacher Farmer Soldier Pilot Barber Tailor Carpenter Astronaut Detective Judge Chef Painter Fisherman Potter Plumber Dentist Librarian Postman Lifeguard
Temple Palace Castle Library Hospital Museum Market Factory Lighthouse Prison Cinema Bakery Garden Village Pyramid Fountain Elevator Balcony Basement Rooftop
Umbrella Spectacles Turban Slipper Necklace Pocket Button Zipper Jacket Sandal Bracelet Wallet Perfume Lipstick Comb Scarf Suitcase Backpack Uniform Saree
Camera Telephone Computer Television Radio Battery Torch Robot Calculator Magnet Telescope Compass Satellite Printer Keyboard Headphone Engine Antenna Switch Alarm
Newspaper Dictionary Envelope Stamp Pencil Eraser Notebook Diary Passport Ticket Calendar Map Letter Poem Signature Homework Blackboard Certificate Novel
Skeleton Heart Tooth Finger Eyebrow Shoulder Moustache Fever Bandage Vaccine Medicine Sneeze Dream Whistle Tattoo Muscle Stomach Tongue Elbow Ghost
Diamond Gold Silver Coin Treasure Anchor Pirate King Queen Crown Sword Shield Dragon Statue Flag Cage Rope Chain Bell Lock
`.trim().split(/\s+/);

const list = (text: string): readonly string[] => text.trim().split(/\s+/);

/** SET-06. Words shared with the main list keep the clue ideas they have there. */
export const PACKS = {
  mixed: { name: 'Mixed', words: WORDS },
  bollywood: { name: 'Bollywood', words: list(`
Heroine Villain Director Stuntman Choreographer Comedian Superstar Gangster Smuggler Policeman Lawyer Grandmother Twins Ghost
Trailer Poster Premiere Interval Climax Flashback Dialogue Sequel Award Autograph Camera Spotlight Costume Makeup Popcorn Theatre
Elopement Engagement Wedding Revenge Kidnapping Amnesia Disguise Slap Locket Letter Roses Downpour Umbrella Sunglasses Moustache Saree
Mansion Courtroom Railway Motorcycle Horse Helicopter Snake Qawwali Dholak Dance Mumbai Switzerland`) },
  food: { name: 'Food', words: list(`
Samosa Biryani Dosa Paratha Paneer Jalebi Kulfi Lassi Chutney Papad Laddoo Pizza Burger Sandwich Omelette Cheese Butter Rice
Tomato Carrot Cucumber Spinach Cabbage Watermelon Pineapple Orange Grapes Strawberry Papaya Guava Coffee Chilli Turmeric Cardamom Vinegar Waiter
Mango Coconut Banana Onion Ginger Pepper Honey Sugar Pickle Noodles Biscuit Popcorn Chocolate Lemon Potato Pumpkin Peanut Mushroom Garlic
Kettle Spoon Oven Lunchbox Teacup`) },
  newYear: { name: 'New Year', words: list(`
Midnight Countdown Calendar Resolution Mocktail Confetti Disco Karaoke Selfie Playlist Loudspeaker Toast Bonfire Barbecue Sweater Fog
Snowman Gift Cake Crown Whistle Crowd Taxi Invitation Guest Mask Clock Alarm Diary Horoscope Treadmill Diet Promise Hug Handshake
January Goa Television Neighbour Leftovers Pyjamas Yawn Concert Applause Glitter Ribbon Tambola Sparkler
Firework Balloon Lantern Garland Candle Dance Guitar Microphone Sunrise Beach Blanket`) },
} as const;

export type Pack = keyof typeof PACKS;
export const PACK_KEYS = Object.keys(PACKS) as Pack[];
