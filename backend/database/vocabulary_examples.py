from __future__ import annotations

import hashlib
import re


PLACEHOLDER_EXAMPLE_RE = re.compile(
    r"^I can use ['\"].+['\"] when talking about .+\.$",
    flags=re.IGNORECASE,
)
LOW_QUALITY_EXAMPLE_PATTERNS = (
    re.compile(r"^The passenger checked the .+ before leaving\.$", flags=re.IGNORECASE),
    re.compile(r"^The teacher wrote the .+ on the board\.$", flags=re.IGNORECASE),
    re.compile(r"^The class discussed the .+ during an environment project\.$", flags=re.IGNORECASE),
    re.compile(r"^We checked the .+ before the trip\.$", flags=re.IGNORECASE),
)

PART_OF_SPEECH_OVERRIDES = {
    "arrive": "verb",
    "board": "verb",
    "boil": "verb",
    "charge": "verb",
    "clean up": "verb",
    "come back": "verb",
    "debug": "verb",
    "download": "verb",
    "finish": "verb",
    "freeze": "verb",
    "get dressed": "verb",
    "go out": "verb",
    "hang up": "verb",
    "install": "verb",
    "maintain": "verb",
    "match": "verb",
    "optimize": "verb",
    "order": "verb",
    "organize": "verb",
    "park": "verb",
    "plan": "verb",
    "plant trees": "verb",
    "postpone": "verb",
    "protect nature": "verb",
    "reduce": "verb",
    "relax": "verb",
    "rent a car": "verb",
    "reuse": "verb",
    "ride": "verb",
    "save water": "verb",
    "search": "verb",
    "sit": "verb",
    "stand": "verb",
    "start": "verb",
    "stream": "verb",
    "streamline": "verb",
    "submit": "verb",
    "swipe": "verb",
    "transfer": "verb",
    "try on": "verb",
    "update": "verb",
    "upload": "verb",
    "walk": "verb",
    "wash": "verb",
    "warm": "adjective",
    "cool": "adjective",
    "wet": "adjective",
    "dry": "adjective",
    "fast": "adjective",
    "slow": "adjective",
    "fresh": "adjective",
    "spicy": "adjective",
    "sweet": "adjective",
    "sour": "adjective",
    "full": "adjective",
    "hungry": "adjective",
    "thirsty": "adjective",
    "comfortable": "adjective",
    "cheap": "adjective",
    "loose": "adjective",
    "striped": "adjective",
    "spotted": "adjective",
    "waterproof": "adjective",
    "synthetic": "adjective",
    "biodegradable": "adjective",
    "mass-produced": "adjective",
    "left": "adverb",
    "right": "adverb",
    "usually": "adverb",
    "regularly": "adverb",
}

TOPIC_PART_OF_SPEECH_OVERRIDES = {
    ("environment", "park"): "noun",
    ("school", "board"): "noun",
    ("travel", "park"): "noun",
}

EXAMPLE_OVERRIDES = {
    ("environment", "park"): "The city planted more trees around the park.",
    ("environment", "clean up"): "Volunteers clean up the beach every weekend.",
    ("environment", "plant trees"): "Students plant trees to make the schoolyard greener.",
    ("environment", "protect nature"): "We protect nature by keeping rivers clean.",
    ("environment", "reduce"): "We reduce plastic waste by carrying reusable bottles.",
    ("environment", "reuse"): "Families reuse glass jars instead of throwing them away.",
    ("environment", "save water"): "Turn off the tap to save water at home.",
    ("school", "board"): "The teacher drew a timeline on the board.",
    ("transportation", "airport"): "The airport was busy before the morning flights.",
    ("transportation", "arrive"): "The train will arrive at platform three.",
    ("transportation", "autonomous vehicle"): "An autonomous vehicle can steer without a human driver.",
    ("transportation", "aviation"): "Aviation safety rules protect passengers and crews.",
    ("transportation", "bike"): "She rides her bike to school every morning.",
    ("transportation", "board"): "Passengers board the train at platform two.",
    ("transportation", "breakdown"): "A breakdown delayed the bus on the highway.",
    ("transportation", "bus"): "The bus stopped near the library.",
    ("transportation", "car"): "The car waited at the red light.",
    ("transportation", "carbon emission"): "Electric buses can reduce carbon emission in cities.",
    ("transportation", "carpool"): "The students carpool to reduce traffic near school.",
    ("transportation", "commute"): "Many workers commute by train each morning.",
    ("transportation", "commuter"): "The commuter bought a monthly rail pass.",
    ("transportation", "congestion"): "Traffic congestion made the trip much slower.",
    ("transportation", "crosswalk"): "Children crossed the street at the crosswalk.",
    ("transportation", "cycle lane"): "The city added a cycle lane beside the road.",
    ("transportation", "delay"): "A delay made the passengers miss the ferry.",
    ("transportation", "departure"): "The departure time changed after the storm.",
    ("transportation", "detour"): "Road repairs forced drivers to take a detour.",
    ("transportation", "driver"): "The driver stopped the bus at the station.",
    ("transportation", "electric vehicle"): "An electric vehicle charged beside the station.",
    ("transportation", "emission"): "New buses produce less emission than older models.",
    ("transportation", "fare"): "The bus fare is cheaper with a student card.",
    ("transportation", "fast"): "The fast train arrived before noon.",
    ("transportation", "ferry"): "The ferry carried cars across the river.",
    ("transportation", "freight"): "Freight trains move goods between cities.",
    ("transportation", "fuel"): "The driver checked the fuel before leaving.",
    ("transportation", "fuel efficiency"): "Fuel efficiency helps drivers save money.",
    ("transportation", "gate"): "Passengers waited at the gate before boarding.",
    ("transportation", "highway"): "The highway was clear after rush hour.",
    ("transportation", "infrastructure"): "Better infrastructure can make travel safer.",
    ("transportation", "intercity"): "The intercity bus connects two large towns.",
    ("transportation", "journey"): "The journey took two hours by train.",
    ("transportation", "lane"): "The taxi moved into the left lane.",
    ("transportation", "left"): "Turn left at the traffic light.",
    ("transportation", "logistics"): "Good logistics keep deliveries on schedule.",
    ("transportation", "mass transit"): "Mass transit helps people travel across the city.",
    ("transportation", "motorbike"): "He rode a motorbike through the narrow street.",
    ("transportation", "navigation"): "Navigation apps help drivers avoid traffic.",
    ("transportation", "park"): "Drivers can park near the station.",
    ("transportation", "parking lot"): "The parking lot was full before the concert.",
    ("transportation", "passenger"): "The passenger showed her ticket to the driver.",
    ("transportation", "pedestrian"): "The pedestrian waited for the green light.",
    ("transportation", "plane"): "The plane landed during heavy rain.",
    ("transportation", "platform"): "The train arrived at the crowded platform.",
    ("transportation", "public transport"): "Public transport is often cheaper than driving.",
    ("transportation", "rail network"): "The rail network links small towns to the capital.",
    ("transportation", "rent a car"): "Tourists can rent a car near the airport.",
    ("transportation", "return ticket"): "She bought a return ticket for the weekend trip.",
    ("transportation", "ride"): "We ride the subway to the museum.",
    ("transportation", "right"): "Turn right after the bridge.",
    ("transportation", "road"): "The road was closed for repairs.",
    ("transportation", "road safety"): "Road safety lessons teach children to cross carefully.",
    ("transportation", "route"): "The bus route passes my house.",
    ("transportation", "rush hour"): "Traffic is heavy during rush hour.",
    ("transportation", "seat"): "He found a seat near the window.",
    ("transportation", "seat belt"): "Always wear a seat belt in the car.",
    ("transportation", "ship"): "The ship carried goods across the sea.",
    ("transportation", "single ticket"): "A single ticket is enough for one journey.",
    ("transportation", "slow"): "The slow bus made the journey longer.",
    ("transportation", "speed limit"): "The speed limit on this road is fifty kilometers per hour.",
    ("transportation", "station"): "The station opened before the first train arrived.",
    ("transportation", "stop"): "The next stop is near the market.",
    ("transportation", "street"): "The street was quiet after midnight.",
    ("transportation", "subway"): "The subway is crowded during rush hour.",
    ("transportation", "taxi"): "The taxi waited outside the hotel.",
    ("transportation", "ticket"): "The ticket showed the seat number.",
    ("transportation", "traffic jam"): "A traffic jam blocked the main road.",
    ("transportation", "traffic light"): "The traffic light turned green.",
    ("transportation", "traffic regulation"): "Traffic regulation keeps drivers and pedestrians safe.",
    ("transportation", "traffic sign"): "The traffic sign warned drivers about a sharp turn.",
    ("transportation", "train"): "The train left the station on time.",
    ("transportation", "tram"): "The tram moved slowly through the city center.",
    ("transportation", "transfer"): "You can transfer to another bus downtown.",
    ("transportation", "transport hub"): "The transport hub connects buses, trains, and taxis.",
    ("transportation", "urban mobility"): "Urban mobility improves when streets are safe for walking.",
    ("transportation", "vehicle"): "The vehicle stopped at the crossing.",
    ("transportation", "vehicle registration"): "Vehicle registration is required before a car can use the road.",
    ("transportation", "walk"): "Many students walk to school on sunny days.",
    ("travel", "airport"): "We arrived at the airport two hours before the flight.",
    ("travel", "bag"): "He packed his bag before the morning trip.",
    ("travel", "beach"): "We walked along the beach after breakfast.",
    ("travel", "bus stop"): "We waited at the bus stop before visiting the museum.",
    ("travel", "key card"): "I used the key card to open my hotel room.",
    ("travel", "museum"): "The museum displayed old maps and travel photos.",
    ("travel", "park"): "We rested in the park after visiting the museum.",
    ("travel", "photo"): "She took a photo of the mountain view.",
    ("travel", "restaurant"): "We found a small restaurant near the beach.",
    ("travel", "room"): "Our room had a view of the city.",
    ("travel", "station"): "We met at the station before taking the train.",
    ("travel", "street"): "We walked down a quiet street near the market.",
    ("travel", "taxi stand"): "The taxi stand was outside the hotel.",
    ("travel", "trip"): "Our trip lasted three days.",
    ("travel", "view"): "The view from the hotel balcony was beautiful.",
    ("travel", "way"): "A local guide showed us the way to the station.",
}

TOPIC_EXAMPLE_TEMPLATES: dict[str, dict[str, list[str]]] = {
    "animals": {
        "noun": ["The zookeeper showed us the {word} during the animal lesson."],
        "verb": ["Animals need to {word} to survive in the wild."],
        "adjective": ["The animal looked {word} in its natural habitat."],
    },
    "clothes": {
        "noun": ["She chose the {word} before going out."],
        "verb": ["You can {word} the outfit before the event."],
        "adjective": ["The outfit was {word} and easy to wear."],
    },
    "culture": {
        "noun": ["The museum guide explained the {word} during the tour."],
        "verb": ["People often {word} traditions during festivals."],
        "adjective": ["The festival felt {word} to visitors from abroad."],
    },
    "daily-routines": {
        "noun": ["The {word} is part of my daily routine."],
        "verb": ["I try to {word} before my day gets busy."],
        "adjective": ["The morning routine was {word} today."],
        "adverb": ["She finished the routine {word} before school."],
    },
    "education": {
        "noun": ["The teacher explained the {word} during the lesson."],
        "verb": ["Students need to {word} before the next lesson."],
        "adjective": ["The lesson was {word} and useful."],
    },
    "environment": {
        "noun": ["The lesson explained why the {word} matters to the environment."],
        "verb": ["Communities can {word} to protect the environment."],
        "adjective": ["The project was {word} and helped the local area."],
    },
    "family": {
        "noun": ["My family talked about the {word} at dinner."],
        "verb": ["Family members try to {word} after an argument."],
        "adjective": ["The family gathering felt {word} and warm."],
    },
    "food-and-drinks": {
        "noun": ["The cook added the {word} to the meal."],
        "verb": ["The cook will {word} the dish carefully."],
        "adjective": ["The meal was {word} and easy to enjoy."],
    },
    "health": {
        "noun": ["The nurse explained the {word} during the check-up."],
        "verb": ["Patients should {word} after following the doctor's advice."],
        "adjective": ["The health plan was {word} for the patient."],
    },
    "hobbies": {
        "noun": ["My hobby project included the {word}."],
        "verb": ["I like to {word} when I have free time."],
        "adjective": ["The hobby felt {word} after a long week."],
    },
    "house-and-furniture": {
        "noun": ["The {word} made the room more comfortable."],
        "verb": ["We need to {word} the room before guests arrive."],
        "adjective": ["The room looked {word} after we cleaned it."],
    },
    "jobs-and-careers": {
        "noun": ["The manager discussed the {word} at work."],
        "verb": ["Workers need to {word} when a project changes."],
        "adjective": ["The career plan was {word} and practical."],
    },
    "school": {
        "noun": ["A {word} was part of today's school lesson."],
        "verb": ["Students {word} during class."],
        "adjective": ["The school task was {word} but manageable."],
    },
    "science": {
        "noun": ["The scientist observed the {word} during the experiment."],
        "verb": ["Researchers need to {word} the results carefully."],
        "adjective": ["The experiment was {word} and easy to follow."],
    },
    "technology": {
        "noun": ["The technician tested the {word} before class."],
        "verb": ["Users can {word} the device after setup."],
        "adjective": ["The device was {word} and simple to use."],
    },
    "transportation": {
        "noun": ["The {word} was important during the journey."],
        "verb": ["Travelers can {word} during the journey."],
        "adjective": ["The bus was {word} during the journey."],
        "adverb": ["The driver turned {word} near the station."],
    },
    "travel": {
        "noun": ["The {word} helped us during the trip."],
        "verb": ["We need to {word} before the trip continues."],
        "adjective": ["The travel plan felt {word} after the guide explained it."],
    },
    "weather": {
        "noun": ["The forecast mentioned the {word} this morning."],
        "verb": ["Water can {word} when the temperature drops."],
        "adjective": ["The weather was {word} this morning."],
    },
}

DEFAULT_EXAMPLE_TEMPLATES = {
    "noun": ["The {word} appeared in a short lesson about {topic}."],
    "verb": ["Learners can {word} during a short lesson about {topic}."],
    "adjective": ["The {topic} example was {word}."],
    "adverb": ["The learner answered {word} during a short lesson about {topic}."],
}


def is_placeholder_vocabulary_example(value: object) -> bool:
    return bool(PLACEHOLDER_EXAMPLE_RE.match(str(value or "").strip()))


def is_low_quality_vocabulary_example(value: object) -> bool:
    text = str(value or "").strip()
    return any(pattern.match(text) for pattern in LOW_QUALITY_EXAMPLE_PATTERNS)


def _normalize_topic_slug(topic_slug: str | None, topic_name: str | None) -> str:
    raw = (topic_slug or topic_name or "").strip().lower()
    return raw.replace("_", "-").replace(" ", "-")


def _topic_label(topic_slug: str | None, topic_name: str | None) -> str:
    label = (topic_name or topic_slug or "English").strip()
    return label.replace("-", " ").lower()


def _normalize_word_key(word: str | None) -> str:
    return re.sub(r"\s+", " ", str(word or "").strip().lower())


def infer_vocabulary_part_of_speech(
    word: str,
    *,
    topic_slug: str | None = None,
    part_of_speech: str | None = None,
) -> str:
    normalized_topic = _normalize_topic_slug(topic_slug, None)
    word_key = _normalize_word_key(word)
    if (normalized_topic, word_key) in TOPIC_PART_OF_SPEECH_OVERRIDES:
        return TOPIC_PART_OF_SPEECH_OVERRIDES[(normalized_topic, word_key)]
    if word_key in PART_OF_SPEECH_OVERRIDES:
        return PART_OF_SPEECH_OVERRIDES[word_key]
    normalized = (part_of_speech or "").strip().lower()
    if normalized and normalized != "unknown":
        return normalized
    return "noun"


def _part_of_speech_bucket(part_of_speech: str | None) -> str:
    normalized = (part_of_speech or "").strip().lower()
    if "verb" in normalized:
        return "verb"
    if "adj" in normalized:
        return "adjective"
    if "adv" in normalized:
        return "adverb"
    return "noun"


def _choose_template(templates: list[str], word: str, topic_slug: str) -> str:
    if len(templates) == 1:
        return templates[0]
    digest = hashlib.sha256(f"{topic_slug}:{word}".encode("utf-8")).hexdigest()
    return templates[int(digest[:8], 16) % len(templates)]


def build_vocabulary_example(
    word: str,
    *,
    topic_slug: str | None = None,
    topic_name: str | None = None,
    part_of_speech: str | None = None,
) -> str:
    clean_word = str(word or "").strip()
    if not clean_word:
        return ""

    normalized_topic = _normalize_topic_slug(topic_slug, topic_name)
    override = EXAMPLE_OVERRIDES.get((normalized_topic, _normalize_word_key(clean_word)))
    if override:
        return override

    label = _topic_label(topic_slug, topic_name)
    bucket = _part_of_speech_bucket(
        infer_vocabulary_part_of_speech(
            clean_word,
            topic_slug=normalized_topic,
            part_of_speech=part_of_speech,
        )
    )
    topic_templates = TOPIC_EXAMPLE_TEMPLATES.get(normalized_topic, {})
    templates = topic_templates.get(bucket) or topic_templates.get("noun") or DEFAULT_EXAMPLE_TEMPLATES[bucket]
    template = _choose_template(templates, clean_word, normalized_topic)
    return template.format(word=clean_word, topic=label)
