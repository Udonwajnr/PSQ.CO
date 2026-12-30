import * as colouredStones from "./coloured-stones";
import * as ringSize from "./ring-size";
import * as silverCare from "./silver-care";

/**
 * The blog, newest first. A post is one file here: `post` describes it and `Body` is the text, whose h2
 * ids match `sections`. To add one, copy a file and list it below.
 *
 * DRAFT COPY for the client to approve.
 */
const entries = [silverCare, ringSize, colouredStones];

export const posts = entries.map(({ post }) => post);
export const findPost = (slug) => entries.find(({ post }) => post.slug === slug) ?? null;
