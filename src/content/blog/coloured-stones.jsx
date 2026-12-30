import Link from "next/link";
import { Figure } from "@/components/storefront/blog/figure";

export const post = {
  slug: "a-short-guide-to-coloured-stones",
  title: "A short guide to coloured stones",
  summary:
    "Peridot, turquoise, moonstone, onyx and pearl: where the colour comes from, how tough each one is, and which to wear every day.",
  published: "2026-12-30",
  minutes: 5,
  cover: {
    src: "/images/editorial/moonstone-ring-roses-wide.webp",
    alt: "Woman among roses in warm light, wearing a moonstone ring",
  },
  sections: [
    { id: "hardness", title: "A word about hardness" },
    { id: "peridot", title: "Peridot" },
    { id: "turquoise", title: "Turquoise" },
    { id: "moonstone", title: "Moonstone" },
    { id: "onyx", title: "Black onyx" },
    { id: "pearl", title: "Freshwater pearl" },
    { id: "choose", title: "Choosing one" },
  ],
};

export function Body() {
  return (
    <>
      <p>
        People ask what a stone means. It is a nice question, and every culture has a different answer. We
        tend to ask a duller one first: what happens to it when you wash the dishes? A stone you love and are
        afraid to wear is a stone you will not wear, so it helps to know a little about how each one behaves.
      </p>
      <p>
        These are five you will meet again and again in silver jewellery. None of them is difficult. They
        simply do not all want the same treatment.
      </p>

      <h2 id="hardness">A word about hardness</h2>
      <p>
        Stones are compared on the Mohs scale, which runs from 1 to 10. Talc is a 1. Diamond is a 10. A stone
        scratches anything with a lower number and is scratched by anything with a higher one.
      </p>
      <p>
        The number to remember is 7, because that is quartz, and quartz is in sand and in ordinary dust. A
        stone softer than 7 will slowly lose its shine if it is wiped with a dusty sleeve every day. That does
        not make it a bad stone. It means it is happier in an earring than on the hand you use for everything.
      </p>
      <p>
        Hard is not the same as tough, either. A hard stone can still chip if it is knocked in the wrong
        place, which is one reason to take rings off before moving furniture.
      </p>

      <h2 id="peridot">Peridot</h2>
      <p>
        Peridot is green all the way through, somewhere between a lime and an olive. Most gemstones are clear
        by nature and get their colour from small impurities. Peridot is different: the iron that makes it
        green is part of the stone itself, so it only ever comes in this one family of colours. It forms deep
        below the crust and is carried up by volcanoes. Small amounts have even been found inside meteorites.
      </p>
      <p>
        It sits at about 6.5 to 7 on the scale, so it can be worn often with a little care. It dislikes two
        things: sudden changes of temperature, and acid. Take it off before you handle vinegar or lemon juice,
        and never clean it with hot water. In evening light it glows, which is reason enough to own one.
      </p>

      <h2 id="turquoise">Turquoise</h2>
      <p>
        Turquoise has been worn for thousands of years, from ancient Egypt to the American Southwest. The blue
        comes from copper, and a greener stone usually has more iron in it. The dark lines that run through
        many pieces are bits of the rock it grew in. Some people look for a clean blue. We like the lines,
        because they mean that no two are alike.
      </p>
      <p>
        It is soft, about 5 to 6, and it is porous, so it drinks. Perfume, oil, sun cream and sweat can all
        sink in and slowly turn it greener. A lot of turquoise is treated with resin to slow this down, which
        is normal, but it is still no reason to soak it. Wipe it with a barely damp cloth, dry it, and leave
        the soap alone.
      </p>

      <Figure
        src="/images/products/turquoise-star-bracelet-in-hand.webp"
        alt="Open hand holding a silver bracelet with a star and turquoise stones"
        caption="The dark lines in turquoise are part of the rock it grew in."
      />

      <h2 id="moonstone">Moonstone</h2>
      <p>
        Hold a moonstone still and it looks like a drop of milk. Move it and a pale blue light slides across
        the surface. The stone is built of very thin layers, and light scatters as it passes between them. The
        effect has a long name, adularescence, and no photograph has ever been fair to it.
      </p>
      <p>
        Those same layers are its weak point. Moonstone is around 6 to 6.5, and a sharp knock can split it
        along a layer. Wear it on the hand you use less, or as earrings or a pendant. Clean it with lukewarm
        water and a soft cloth, and keep it far from ultrasonic machines.
      </p>

      <h2 id="onyx">Black onyx</h2>
      <p>
        Onyx is a kind of chalcedony, which belongs to the quartz family. Solid black is rare in nature, so
        nearly all black onyx has been dyed, using a method that goes back to the Romans. That is accepted
        practice and nothing to be shy about, but you should know it, because strong cleaners and long hours
        in bright sun can fade the colour.
      </p>
      <p>
        At about 6.5 to 7 it takes daily life well. Against hammered silver it does something no other stone
        does: it disappears, and makes the metal look brighter.
      </p>

      <h2 id="pearl">Freshwater pearl</h2>
      <p>
        A pearl is not a stone at all. It is made by an animal, layer over layer, around something that
        annoyed it. Freshwater pearls grow in mussels in lakes and rivers, and come in soft whites, pinks and
        lilacs, often in shapes that are nowhere near round.
      </p>
      <p>
        They are also the softest thing here, about 2.5 to 4.5, and anything acidic will hurt them. The old
        rule is a good one: last on, first off. Put them on after your perfume, wipe them with a soft cloth
        when you come home, and store them away from anything with corners. Oddly enough, they do better when
        they are worn. Left for years in a very dry place, they can crack.
      </p>

      <h2 id="choose">Choosing one</h2>
      <p>If you want a short answer, here it is:</p>
      <ul>
        <li>
          <strong>For every day, on your hand:</strong> black onyx or peridot.
        </li>
        <li>
          <strong>For earrings and necklaces:</strong> any of them. They get far fewer knocks up there.
        </li>
        <li>
          <strong>For evenings and careful hands:</strong> moonstone, turquoise and pearl.
        </li>
      </ul>
      <p>
        A better answer is to pick the one you keep looking back at. You can filter the{" "}
        <Link href="/shop">shop</Link> by colour, and each product page lists its materials. If you want to
        know more about a particular stone before you decide, <Link href="/contact">ask us</Link>. We would
        much rather answer a question than have you guess.
      </p>
      <p>
        And look after the silver around it as well. Our{" "}
        <Link href="/blog/how-to-look-after-silver">guide to silver care</Link> covers that part.
      </p>
    </>
  );
}
