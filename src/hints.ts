// Clue ideas for the practice bots (BOT-02), one line for each word in words.ts.
const LINES = `
Mango: juice, summer, pulp, orchard, Alphonso
Coconut: beach, chutney, palm, hard shell, water inside
Banana: peel, yellow, bunch, milkshake, slippery
Onion: tears, layers, bhaji, chopping, pink
Ginger: tea, root, sore throat, spicy, redhead
Pepper: sneeze, black, grinder, salt's friend, steak
Honey: bees, sweet, golden, jar, bear
Sugar: cube, sweet, cane, diabetes, crystals
Pickle: jar, sour, lime, grandmother, oily
Noodles: Maggi, slurp, chopsticks, two minutes, Chinese
Biscuit: tea time, dunk, crumbs, Parle, crunchy
Popcorn: cinema, burst, maize, bucket, microwave
Chocolate: Valentine, cocoa, dark, bar, melts
Lemon: sour, nimbu, squeeze, yellow, soda
Potato: chips, samosa, mashed, underground, starch
Pumpkin: Halloween, orange, carve, carriage, pie
Peanut: chikki, shell, allergy, elephant snack, roadside
Mushroom: umbrella shape, forest, fungus, pizza, damp
Garlic: vampire, cloves, naan, smell, bread
Kettle: whistle, boil, steam, hostel, tea
Spoon: stir, soup, cutlery, ladle's child, medicine dose
Plate: dinner, thali, serve, smash, crockery
Bottle: cork, milk, thirsty, message inside, recycle
Bucket: bath, mop, handle, list, ice challenge
Oven: bake, hot, cake, preheat, pizza
Knife: sharp, cut, butcher, chopping, blade
Basket: picnic, fruit, woven, shopping, laundry
Lunchbox: office, tiffin, dabba, school, Mumbai
Teacup: saucer, storm, chai, porcelain, small handle
Candle: wax, power cut, flame, birthday, wick
Matchbox: strike, fire, tiny, sticks, kitchen
Broom: sweep, witch, dust, Harry's ride, corner
Mirror: reflection, selfie, seven years, vanity, glass
Pillow: sleep, soft, feathers, fight, head
Blanket: winter, cosy, bed, warm, wool
Curtain: window, stage, drape, privacy, rod
Ladder: climb, snakes, steps, painter, bad luck
Hammer: nail, Thor, bang, tool, carpenter
Railway: platform, track, station, coolie, signal
Aeroplane: pilot, runway, wings, take-off, clouds
Rickshaw: three wheels, meter, auto, driver, narrow lanes
Bicycle: pedal, chain, two wheels, helmet, eco
Tractor: farm, plough, big wheels, field, Punjab
Ambulance: siren, emergency, 108, patient, hurry
Submarine: periscope, underwater, navy, torpedo, deep
Helicopter: rotor, hover, chopper, helipad, rescue
Rocket: ISRO, launch, space, Diwali, countdown
Truck: highway, cargo, horn please, dhaba, heavy
Ferry: crossing, harbour, boat, passengers, island hop
Scooter: Vespa, helmet, Bajaj, two wheels, kick start
Bridge: river, cross, Howrah, London, card game
Tunnel: dark, underground, mountain, light at end, metro
Airport: check-in, luggage, passport, duty free, runway
Harbour: ships, dock, port, anchor, Sydney
Highway: toll, fast, lanes, road trip, trucks
Petrol: pump, fuel, price hike, litre, car
Helmet: safety, head, biker, batsman, fine
Traffic: jam, signal, horn, Bengaluru, red light
Moon: tide, night, Chandrayaan, crescent, Armstrong
Rainbow: seven, colours, after rain, arc, pot of gold
Thunder: loud, storm, lightning's partner, clouds, rumble
Desert: camel, sand, Thar, oasis, dunes
Volcano: lava, erupt, ash, Pompeii, crater
Island: surrounded, castaway, Andaman, beach, Robinson
River: Ganga, bank, flow, boat, delta
Mountain: Himalaya, peak, climb, snow, trek
Waterfall: Niagara, Jog, cascade, spray, cliff
Forest: trees, Mowgli, jungle, green, wild
Beach: Goa, sand, waves, sunbathe, shells
Glacier: ice, melting, slow, Siachen, polar
Cloud: fluffy, sky, storage, grey, rain maker
Earthquake: shake, Richter, tremor, collapse, plates
Monsoon: umbrella, Kerala, June, puddles, pakora weather
Shadow: follows you, dark, sun, puppet, silhouette
Sunrise: morning, east, dawn, Kanyakumari, early
Planet: orbit, Mars, round, Saturn, solar
Comet: tail, Halley, space, icy, streak
Ocean: Pacific, deep, whale, waves, blue
Elephant: trunk, tusk, Ganesha, memory, huge
Tiger: stripes, national animal, Sundarbans, roar, safari
Peacock: feathers, dance, national bird, blue, proud
Camel: hump, Rajasthan, desert ship, thirsty, spit
Monkey: banana lover, mischief, tail, Hanuman, tree
Crocodile: tears, jaws, swamp, handbag, reptile
Parrot: talks, green, pirate's shoulder, repeat, beak
Butterfly: caterpillar, wings, stomach nerves, colourful, cocoon
Spider: web, eight legs, Peter Parker, fly trap, creepy
Tortoise: slow, shell, hare, long life, race winner
Rabbit: carrot, hop, ears, magician's hat, burrow
Dolphin: smart, leap, friendly, sonar, sea
Octopus: eight arms, ink, tentacles, suckers, Paul
Penguin: tuxedo, Antarctica, waddle, ice, Pingu
Giraffe: long neck, tall, spots, Africa, treetop
Snake: venom, slither, charmer, Nag, ladders
Eagle: soar, sharp eyes, America, talons, nest
Goat: horns, bleat, eats anything, Messi, hill
Mosquito: bite, buzz, malaria, coil, net
Wedding: band, shaadi, bride, mehendi, garlands
Birthday: cake, candles, gift, yearly, balloons
Festival: Diwali, holiday, celebrate, sweets, crowd
Lantern: Diwali, glow, paper, kandil, hang
Firework: Diwali, bang, sky, sparkle, new year
Balloon: helium, pop, party, inflate, float
Garland: flowers, marigold, bride, temple, welcome
Drum: beat, sticks, dhol, Ringo, loud
Guitar: strings, strum, rock star, chords, six
Flute: Krishna, blow, bamboo, holes, Chaurasia
Piano: keys, black and white, Mozart, concert, pedals
Trumpet: brass, blow, jazz, announcement, elephant sound
Dance: Bharatanatyam, steps, floor, Prabhu Deva, rhythm
Theatre: stage, actor, curtain call, drama, Broadway
Circus: clown, tent, trapeze, joker, ring
Carnival: Rio, parade, rides, masks, Goa
Puppet: strings, kathputli, Pinocchio, hand, control
Magician: wand, rabbit, abracadabra, tricks, top hat
Orchestra: conductor, violins, symphony, baton, musicians
Microphone: singer, stage, mute, karaoke, loud
Cricket: bat, Sachin, wicket, IPL, insect
Football: goal, Messi, kick, World Cup, referee
Chess: king, checkmate, Anand, board, sixty-four
Kite: Uttarayan, string, fly, wind, manjha
Carrom: striker, queen, pockets, powder, board
Badminton: shuttle, Sindhu, racket, net, smash
Wrestling: Dangal, akhada, mud, pin down, Phogat
Marathon: run, forty-two, Greek, exhausted, long
Trophy: winner, cup, shiny, lift, cabinet
Umpire: finger up, no ball, white coat, decision, neutral
Stadium: crowd, floodlights, Wankhede, seats, match
Medal: Olympics, gold, Neeraj, podium, neck
Swimming: pool, goggles, Phelps, freestyle, float
Archery: arrow, target, Arjuna, bow, bullseye
Dice: six, Ludo, roll, Shakuni, cube
Puzzle: jigsaw, pieces, brain, solve, crossword
Swing: park, back and forth, jhula, playground, ropes
Hockey: stick, Dhyan Chand, Chak De, goalie, puck
Gymnast: flip, flexible, Dipa, balance beam, somersault
Referee: whistle, red card, football, cards, rules
Doctor: stethoscope, clinic, prescription, white coat, apple away
Teacher: classroom, blackboard, homework, September fifth, chalk
Farmer: crops, field, harvest, tractor, soil
Soldier: border, army, salute, uniform, brave
Pilot: cockpit, captain, fly, aviator glasses, take-off
Barber: haircut, scissors, salon, shave, chair
Tailor: stitch, measure, darzi, blouse, tape
Carpenter: wood, saw, furniture, Jesus, nails
Astronaut: space, Rakesh Sharma, floating, NASA, suit
Detective: Sherlock, clues, Byomkesh, magnifying glass, mystery
Judge: court, gavel, order order, verdict, wig
Chef: kitchen, Sanjeev Kapoor, tall hat, recipe, restaurant
Painter: brush, Picasso, canvas, easel, walls
Fisherman: net, boat, catch, hook, patience
Potter: wheel, clay, Harry, pots, kumbhar
Plumber: pipes, leak, tap, Mario, wrench
Dentist: teeth, drill, cavity, chair, fear
Librarian: books, quiet, shh, catalogue, shelves
Postman: letters, khaki, doorbell, bicycle, deliver
Lifeguard: beach, whistle, rescue, Baywatch, pool
Temple: bell, prayer, priest, barefoot, prasad
Palace: Mysore, king, royal, Rajasthan, luxurious
Castle: moat, Dracula, knight, sand, fort
Library: silence, books, shelves, study, borrow
Hospital: ward, nurse, surgery, patients, visiting hours
Museum: ancient, artefacts, Louvre, display, guide
Market: bargain, vegetables, stalls, stocks, crowded
Factory: machines, chimney, workers, Wonka, production
Lighthouse: ship guide, beam, coast, tall, rocks
Prison: jail, bars, Tihar, escape, warden
Cinema: Bollywood, screen, tickets, interval, popcorn place
Bakery: bread, cake, pav, fresh smell, dough
Garden: flowers, lawn, Eden, plants, watering
Village: panchayat, rural, Swades, huts, well
Pyramid: Egypt, pharaoh, triangle, mummy, Giza
Fountain: water jet, coins, Trevi, pen, plaza
Elevator: lift, floors, buttons, up and down, stuck
Balcony: view, railing, flat, Romeo, plants
Basement: below, parking, underground, storage, cellar
Rooftop: terrace, chhat, top, stargazing, kites
Umbrella: rain, black, Rihanna, open, monsoon
Spectacles: eyes, Gandhi, frame, reading, vision
Turban: pagdi, Sikh, wrapped, head, royal
Slipper: chappal, flip-flop, Cinderella, mother's weapon, foot
Necklace: jewellery, pearls, neck, mangalsutra, gold
Pocket: jeans, keys, money, kangaroo, hanky
Button: shirt, press, hole, sew, click
Zipper: jeans, stuck, YKK, bag, fly
Jacket: leather, winter, biker, zip, coat
Sandal: summer, straps, soap, foot, Mysore
Bracelet: wrist, charm, bangle, jewellery, Salman
Wallet: money, cards, leather, stolen, Paytm
Perfume: smell, spray, attar, Paris, bottle
Lipstick: red, makeup, kiss, mirror, shade
Comb: hair, teeth, parting, barber, tangles
Scarf: neck, winter, knitted, silk, wrap
Suitcase: travel, pack, wheels, airport, clothes
Backpack: school, shoulders, trek, straps, zip
Uniform: school, same clothes, police, ironed, nurse
Saree: drape, Kanjeevaram, silk, six yards, pallu
Camera: photo, click, lens, Nikon, flash
Telephone: ring, Graham Bell, dial, hello, receiver
Computer: mouse, screen, Babbage, type, virus
Television: remote, serial, channel, sofa, Doordarshan
Radio: FM, Mann Ki Baat, tune, jockey, waves
Battery: charge, dead, cell, power, AA
Torch: beam, dark, camping, Olympic, bulb
Robot: Rajinikanth, metal, Asimov, programmed, Chitti
Calculator: maths, sums, buttons, accountant, plus
Magnet: attract, fridge, poles, iron, horseshoe
Telescope: stars, Galileo, far, lens, Hubble
Compass: north, direction, needle, geometry box, explorer
Satellite: orbit, Aryabhata, dish, GPS, signal
Printer: paper, ink, office, jam, copies
Keyboard: type, QWERTY, computer, letters, Casio
Headphone: music, ears, Bluetooth, noise cancel, podcast
Engine: motor, horsepower, train, search, bonnet
Antenna: signal, roof, insect, TV, receive
Switch: light, on off, Nintendo, wall, change
Alarm: wake up, clock, snooze, fire, morning
Newspaper: morning, headlines, Times, editor, print
Dictionary: meanings, Oxford, words, thick, spelling
Envelope: letter, shagun, seal, post, address
Stamp: postage, collect, album, lick, passport
Pencil: sharpen, HB, sketch, lead, write
Eraser: mistake, rubber, remove, Nataraj, blackboard
Notebook: ruled, pages, write, class, Ryan Gosling
Diary: secret, daily, Anne Frank, dear, private
Passport: visa, travel, immigration, blue book, abroad
Ticket: Tatkal, entry, conductor, lottery, waiting list
Calendar: dates, months, wall, January, Mayan
Map: Google, directions, treasure, atlas, X marks
Letter: alphabet, post, love, write, dear sir
Poem: rhyme, Tagore, verse, stanza, haiku
Signature: cheque, autograph, sign, bank, style
Homework: school, dog ate it, evening, copy, teacher
Blackboard: chalk, classroom, duster, writing, dark
Certificate: degree, framed, proof, course, birth
Novel: Chetan Bhagat, fiction, chapters, author, paperback
Skeleton: bones, X-ray, Halloween, closet, skull
Heart: love, beat, red, Valentine, pump
Tooth: fairy, brush, root canal, sweet, wisdom
Finger: ring, five, point, print, thumb's neighbour
Eyebrow: thread, raise, Frida, arch, face
Shoulder: cry on, bag, shrug, cold, arm top
Moustache: Virappan, twirl, upper lip, wax, Dali
Fever: thermometer, Paracetamol, hot, shivering, Saturday night
Bandage: wound, wrap, Band-Aid, mummy, first aid
Vaccine: injection, Covid, polio, immunity, dose
Medicine: tablet, chemist, bitter, cure, syrup
Sneeze: achoo, bless you, cold, tissue, dust
Dream: sleep, nightmare, Inception, Martin Luther King, night
Whistle: referee, blow, cooker, seeti, train
Tattoo: ink, needle, permanent, arm, design
Muscle: gym, biceps, strong, protein, flex
Stomach: hungry, digest, belly, ache, acid
Tongue: taste, lick, twister, mouth, Einstein photo
Elbow: bend, funny bone, arm, nudge, joint
Ghost: haunted, boo, white sheet, Bhoot, spirit
Diamond: forever, Kohinoor, ring, carat, cards
Gold: jewellery, yellow metal, Dhanteras, medal, Olympic first
Silver: second place, metal, anniversary, shiny, anklet
Coin: toss, rupee, heads, collector, change
Treasure: chest, pirates, hidden, map, gold
Anchor: ship, news, heavy, drop, sailor
Pirate: Jack Sparrow, eye patch, hook, ship, Somalia
King: crown, throne, chess, Shah Rukh, ruler
Queen: Elizabeth, Kangana, bee, throne, Freddie
Crown: jewels, king, head, Miss World, royal
Sword: Shivaji, fight, sheath, fencing, samurai
Shield: protect, Captain America, warrior, defence, trophy
Dragon: fire, China, scales, Khaleesi, wings
Statue: Liberty, Unity, stone, still, sculptor
Flag: tricolour, hoist, nation, pole, August fifteenth
Cage: bird, zoo, bars, trapped, lion
Rope: tug of war, climb, skipping, knot, thick
Chain: bicycle, links, gold, prisoner, pull to stop
Bell: temple, school, ring, jingle, ding
Lock: key, door, Aligarh, safe, Godrej
Heroine: leading lady, actress, glamour, love interest, dances in snow
Villain: evil laugh, bad guy, scar, henchmen, wicked
Director: action, cut, chair with name, boss on set, megaphone
Stuntman: jumps, danger, double, crash mat, broken bones
Choreographer: steps, dance teacher, five six seven, rehearsal, backup dancers
Comedian: jokes, funny, laughter, stand-up, timing
Superstar: fans, Rajinikanth, famous, bodyguards, waves from balcony
Gangster: underworld, don, guns, black car, bhai
Smuggler: gold biscuits, border, night boat, illegal, hidden suitcase
Policeman: siren, khaki, arrives late, handcuffs, lathi
Lawyer: objection, black coat, argues, milord, fees
Grandmother: nani, stories, knitting, old lady, laddoos
Twins: lookalike, double role, same face, separated, birth
Trailer: preview, two minutes, teaser, coming soon, YouTube
Poster: wall, printed, glue, big faces, advert
Premiere: red carpet, first show, celebrities, opening night, flashbulbs
Interval: samosa time, halfway, break, toilet queue, lights on
Climax: ending, final fight, peak, last scene, everything explodes
Flashback: memory, black and white, past, years ago, blurry
Dialogue: lines, famous speech, kitne aadmi, spoken, memorise
Sequel: part two, again, continues, number after name, follow-up
Award: trophy, thank you speech, best actor, envelope, ceremony
Autograph: signature, fan's request, pen, notebook, scribble
Spotlight: stage beam, bright circle, centre of attention, theatre lamp, shine
Costume: fancy dress, wardrobe, outfit, sequins, character's clothes
Makeup: lipstick, foundation, vanity van, brush, beauty
Elopement: run away, secret marriage, parents refused, night train, young couple
Engagement: ring, before marriage, fiance, sagai, busy tone
Revenge: badla, payback, angry son, served cold, vow
Kidnapping: ransom, tied up, blindfold, phone call, warehouse
Amnesia: forgot everything, head injury, who am I, memory gone, accident
Disguise: fake beard, hidden identity, wig, spy, undercover
Slap: thappad, cheek, five fingers, loud smack, echo
Locket: half pendant, lost brother, necklace, tiny photo, chain
Roses: red, thorns, Valentine, bouquet, petals
Downpour: wet saree, monsoon, soaked, puddles, heavy
Sunglasses: shades, cool, Dabangg, dark, beach eyes
Mansion: haveli, chandelier, rich family, big staircase, servants
Courtroom: judge, order order, witness, tareekh, hammer
Motorcycle: Sholay friends, sidecar, vroom, two wheels, Bullet
Horse: gallop, groom rides, saddle, neigh, race
Qawwali: clapping, Sufi, dargah, harmonium, singing contest
Dholak: two sides, sangeet, beat, hands, folk
Mumbai: dreams, vada pav, Marine Drive, local trains, financial capital
Switzerland: snow songs, Alps, watches, neutral, cheese
Samosa: triangle, aloo inside, fried, chai partner, party snack
Biryani: Hyderabad, dum, layers, saffron, Friday lunch
Dosa: crispy, sambar, south Indian, fermented, long roll
Paratha: stuffed, tawa, Punjabi breakfast, curd, flaky
Paneer: cottage cheese, palak, white cubes, vegetarian favourite, tikka
Jalebi: spiral, orange, syrup, fafda, sticky
Kulfi: matka, frozen, stick, pistachio, summer dessert
Lassi: Punjab, tall glass, curd, sweet or salty, churned
Chutney: green, dip, mint, side, grind
Papad: thin, crackle, roasted, sun dried, Lijjat
Laddoo: Ganesha, round sweet, Tirupati, motichoor, good news
Pizza: slices, Italy, delivery, toppings, thirty minutes
Burger: bun, patty, fast, drive through, fries alongside
Sandwich: two slices, grilled, between, Subway, picnic
Omelette: eggs, breakfast, beaten, frying pan, masala
Cheese: mouse, holes, say it, stretchy, cow product
Butter: Amul, spread, melts, naan, slippery fingers
Rice: grains, paddy, steamed, wedding throw, pulao
Tomato: ketchup, red, festival in Spain, soup, squashy
Carrot: halwa, rabbit, orange, eyesight, snowman nose
Cucumber: cool, eyes, salad, green slices, raita
Spinach: Popeye, palak, iron, leafy, strong arms
Cabbage: leaves, round, coleslaw, momo filling, green head
Watermelon: seeds, summer, big, stripes, red inside
Pineapple: crown, spiky, Hawaii, SpongeBob, tropical rings
Orange: Nagpur, peel, vitamin C, fruit and shade, segments
Grapes: bunch, sour fox, wine, Nashik, vine
Strawberry: Mahabaleshwar, cream, tiny seeds, red heart, jam
Papaya: black seeds, orange inside, digestion, soft, raw salad
Guava: Allahabad, salt and masala, pink inside, parrot's favourite, tree
Coffee: filter, awake, beans, barista, morning
Chilli: hot, green, burning tongue, lemon's hanging partner, red powder
Turmeric: yellow, golden milk, haldi, wound, stains
Cardamom: elaichi, green pod, chai, mouth freshener, aromatic
Vinegar: sour, Chinese table, acid, cleaning, pickling
Waiter: menu, tray, tips, serves, restaurant
Midnight: twelve, Cinderella, dark, owl, clock hands together
Countdown: ten nine eight, rocket, waiting, backwards, zero
Resolution: broken by February, promise, screen pixels, gym, fresh start
Mocktail: umbrella glass, no alcohol, mint, bar, fruity
Confetti: paper bits, throw, colourful mess, cannon, celebration
Disco: mirror ball, seventies, flashing lights, Mithun, floor
Karaoke: off key, lyrics on screen, sing along, Japan, brave
Selfie: front lens, stick, pout, arm's length, group
Playlist: songs, Spotify, shuffle, party music, queue
Loudspeaker: volume, DJ, woofer, noise complaint, bass
Toast: bread, cheers, raise a glass, burnt, jam
Bonfire: logs, Lohri, warmth, camp, flames
Barbecue: grill, skewers, charcoal, smoky, tikka
Sweater: wool, knitted, winter, mother insists, pullover
Fog: Delhi, flights delayed, can't see, winter morning, headlights
Snowman: carrot nose, melts, Olaf, scarf, white
Gift: wrapping, surprise, birthday, box, bow
Cake: candles, slice, icing, bakery, smeared on face
Crowd: stadium, many people, pushing, station, packed
Taxi: meter, Uber, yellow and black, ride home, driver
Invitation: card, RSVP, please come, wedding, envelope
Guest: visitor, atithi, doorbell, extra plate, stays too long
Mask: face cover, Covid, carnival, hidden, Zorro
Clock: tick, hands, wall, hours, cuckoo
Horoscope: stars, Leo, prediction, newspaper column, kundli
Treadmill: running nowhere, gym, belt, sweat, speed
Diet: salad, lose weight, starts Monday, no sweets, calories
Promise: pinky, word, kasam, keep, break
Hug: arms, jadoo ki jhappi, squeeze, warm, teddy
Handshake: palms, deal, hello, firm, business
January: first, Republic Day, cold month, thirty-one, beginning
Goa: beaches, scooters, Portuguese, holiday plan, cashew
Neighbour: next door, borrows sugar, wall between, complains, building
Leftovers: fridge, yesterday's dinner, tiffin, reheated, remaining
Pyjamas: night suit, comfy, sleep, drawstring, lazy Sunday
Yawn: sleepy, open mouth, bored, contagious, tired
Concert: live music, tickets, stage, singer, waving phones
Applause: clapping, audience, bravo, appreciation, standing
Glitter: sparkly, craft, everywhere forever, shiny dust, nails
Ribbon: bow, cutting ceremony, hair, inauguration, tied
Tambola: housie, numbers, full house, tickets, early five
Sparkler: phuljhadi, Diwali, handheld, glowing wire, children
`;

export const HINTS: ReadonlyMap<string, readonly string[]> = new Map(
  LINES.trim().split('\n').map(line => {
    const at = line.indexOf(':');
    return [line.slice(0, at), line.slice(at + 1).split(',').map(h => h.trim())];
  }),
);
