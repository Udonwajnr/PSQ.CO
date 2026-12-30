import Link from "next/link";
import { Figure } from "@/components/storefront/blog/figure";

export const post = {
  slug: "find-your-ring-size-at-home",
  title: "Find your ring size at home",
  summary:
    "A strip of paper, a ruler and the right time of day. How to measure, how to check yourself, and what to do between two sizes.",
  published: "2026-12-30",
  minutes: 5,
  cover: {
    src: "/images/instagram/gemstone-rings-three-hands.webp",
    alt: "Three hands together, wearing silver rings with coloured stones",
  },
  sections: [
    { id: "number", title: "What the number means" },
    { id: "paper", title: "The paper way" },
    { id: "ring", title: "The ring-you-own way" },
    { id: "when", title: "Fingers change during the day" },
    { id: "wide", title: "Wide rings and big knuckles" },
    { id: "between", title: "Between two sizes" },
  ],
};

export function Body() {
  return (
    <>
      <p>
        A ring that fits is one you forget about. It slides over the knuckle with a small push, sits still,
        and comes off again when you want it to. A ring that does not fit is one you think about all day,
        either because it pinches or because you are quietly afraid of losing it down a sink.
      </p>
      <p>
        You do not need a jeweller to find your size. You need a strip of paper, a pen, a ruler with
        millimetres, and a little patience, because the first measurement is almost always slightly wrong.
      </p>

      <h2 id="number">What the number means</h2>
      <p>
        Our ring sizes are the distance around the inside of the ring, in millimetres. A size 54 is 54
        millimetres around. There is no secret chart to learn: if your finger measures 54, you are a 54.
      </p>
      <p>
        Other countries count differently. The United States uses its own scale, where a 54 is roughly a 6¾,
        and Britain uses letters. If you know your size in one of those, the table in our{" "}
        <Link href="/size-guide">size guide</Link> will bring you close, but measure anyway. A conversion can
        be off by half a size, and half a size is the difference between comfortable and not.
      </p>

      <h2 id="paper">The paper way</h2>
      <ol>
        <li>Cut a strip of paper about half a centimetre wide and ten centimetres long.</li>
        <li>
          Wrap it around the base of the finger you want the ring for. Snug, but not tight: you should be able
          to slide it a little.
        </li>
        <li>Mark the place where the paper meets itself.</li>
        <li>Lay the strip flat against a ruler and read the distance in millimetres. That is your size.</li>
        <li>Do it twice more, and take the number you get most often.</li>
      </ol>
      <p>
        Use paper, not string. String stretches as you pull it, and it twists, so it nearly always tells you
        that your finger is smaller than it is. A tape measure for sewing is fine if it is thin enough to lie
        flat.
      </p>
      <p>
        Then check the knuckle. Wrap the same strip around the widest part. If your knuckle is much bigger
        than the base of your finger, your best size is somewhere between the two numbers: big enough to pass,
        small enough not to spin.
      </p>

      <h2 id="ring">The ring-you-own way</h2>
      <p>
        If you already have a ring that fits the same finger, let it do the work. Put it on the ruler and
        measure straight across the inside, from one inner edge to the other, at the widest point. Do not
        include the metal. Multiply that number by 3.14 and you have the size.
      </p>
      <p>
        So a ring that is 17.2 millimetres across is 17.2 times 3.14, which is 54. Be careful here, because a
        small mistake grows. One millimetre too much across the middle adds more than three to the size.
        Measure a few times and look straight down at the ruler, not from the side.
      </p>
      <p>
        Make sure it is the right finger, too. The same finger on your other hand can easily be a size
        different, and the hand you write with is usually the larger one.
      </p>

      <Figure
        src="/images/instagram/stacked-rings-on-stone-mono.webp"
        alt="Hands stacked with rings, resting on rock, in black and white"
        caption="Several rings on one finger behave like one wide ring. Measure for the stack, not for the single."
      />

      <h2 id="when">Fingers change during the day</h2>
      <p>
        Your fingers are smallest in the morning and when you are cold. They swell in the heat, after salty
        food, on a flight, after a run and during pregnancy. The change can be a full size or more, which is
        why a ring that fits perfectly at breakfast can feel like a mistake by four in the afternoon.
      </p>
      <p>
        Measure at the end of an ordinary day, when you are warm and rested. If you live somewhere hot,
        measure in the heat, because that is how you will be wearing it. If you can, do it again on another
        day and compare.
      </p>

      <h2 id="wide">Wide rings and big knuckles</h2>
      <p>
        A thin band touches a little of your finger. A wide one covers a lot of it, and feels tighter at
        exactly the same size. For a band wider than about six millimetres, most people are happier going up
        by one size. The same is true when you stack three or four thin rings on one finger, because together
        they behave like a single wide one.
      </p>
      <p>
        Heavy tops have the opposite problem. A ring with a large stone wants to roll toward your little
        finger, and a loose fit makes it worse. For those, stay with your true size and do not go up just to
        be safe.
      </p>
      <p>
        If your knuckle is large and the finger below it is slim, look at open rings. The gap lets them pass
        the joint and close up again. Adjust them once, gently, and then leave them: bending silver back and
        forth is how it breaks.
      </p>

      <h2 id="between">Between two sizes</h2>
      <p>
        Take the larger one. A ring that is slightly loose can be worn on the next finger along, or held in
        place by a snug ring in front of it. A ring that is slightly tight goes in a drawer.
      </p>
      <p>
        To check the fit when it arrives, make a fist. It should not hurt. Then hold your hand down and shake
        it. The ring should stay where it is. Last, take it off: a small push at the knuckle is right, a fight
        is not.
      </p>
      <p>
        If it is wrong in spite of all this, it can come back. Our{" "}
        <Link href="/delivery-and-returns">delivery and returns page</Link> explains how. And if you are
        buying for somebody else, borrow a ring they already wear on that finger, measure it the second way,
        and put it back before they notice.
      </p>
    </>
  );
}
