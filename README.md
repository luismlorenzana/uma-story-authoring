# Uma Story Authoring

## Original Uma authoring

The owner ideates the characters and develops them with the Uma team. Start with the private sibling `uma-canon` workspace,
the [adult Heroine roster](http://127.0.0.1:4327/roster.html) and the owner’s brief. Write each character’s adult life, motivations,
voice, backstory and relationships for Uma. Keep the story’s names and roles consistent with
the neutral soul IDs and published cast. Use current Uma material to develop or revise a scene.

Run `pnpm install` and `pnpm start`. Open the [Story Sandbox](http://127.0.0.1:4322) and choose Cyberpunk, Quest, or Farm. The loopback hub serves the Quest and Cyberpunk readers and Farm canon story notes.

| Book | Private story files and verdicts |
| --- | --- |
| Cyberpunk | `content/cyberpunk/book/stories/` |
| Quest | `content/quest/canon/backstories.json` and the dossiers in `content/quest/book/text/heroines/` |
| Farm canon notes | `content/farm/book/` |

Run with Node 22 or newer. Set `UMA_STORY_CONTENT` to change the private content root and `UMA_STORY_PORT` to change the port.
Set `UMA_WORKSPACE` if the game checkouts are elsewhere, or set `UMA_QUEST_ROOT`, `UMA_FARM_ROOT`, or `UMA_CYBERPUNK_ROOT` individually.
All three Canon Characters pages read the current neutral roster from the local Uma Platform checkout. UMA_NEUTRAL_ROSTER can point to another copy of that feed.
All three books validate through the corresponding game code. The Farm **Duos** page previews bond levels and all four nightly beats in either speaker order through the same resolver the game uses. Each Farm character's page shows her solo **Night visits** (`nightVisits` in her bible): every married-life visit, its kind and conditions, and its four beats. Game release packing continues to use each game's own schema and publication command.

Quest opens on canon backstories. Every profile is keyed by soul ID and uses its current canon display name and party.

Author Quest dossiers in `content/quest/book/text/heroines/`. The local backstory export is keyed by `soulId`.
Its relationship keeps the Quest `antagonistId` and authored text. Use `{{heroine}}` in prose where the reader should insert
the current canon display name. The local `/quest/backstories.json` endpoint resolves names and party numbers for readers.
The current Farm and Quest manuscript sheets and Cyberpunk's authoring cast carry the same canonical names as their
working registers. Run `pnpm canon:check-books` to verify the three cast registers against the neutral feed and each
book's manuscript files. The naming pass creates a new working revision. Published books retain their original bytes
and acceptance receipts.

Farm and Cyberpunk author character and relationship prose in the working book text and registers. Their local story notes exports use
`soulId` for each profile and relationship participant. Prose may reference a canon name with `{{soul-…}}` using the full ID.
The local `/farm/story-notes.json` and `/cyberpunk/story-notes.json` endpoints resolve current names. Cyberpunk duet links
open their existing manuscript chapters.

Cyberpunk opens on a complete reading library. Campaign, Characters, Relationships & Home, Connected Cast, World & Lore, Ship & Operations, Combat Writing, and the Review Desk organise the current authored material. Scripts show every scene and Captain/Trust/Heart branch in full. Search includes dialogue, daily topics, scene identifiers, bibles, evidence, calls and events. Old chapter and review links continue to resolve. Historical audits are separated from the current roadmap.

Its private `campaign-outline.json` holds the campaign outline; optional `authoring/review-library.json` supplies current journey/profile and scene-review metadata. Verdicts still use the same ignored `reviews.json`. Canon characters and parties come from the neutral roster. Character art is available through the album links in the canon directory.

Quest, Farm and Cyberpunk use their current game release workflows.

Commit source code and synthetic fixtures only. Keep long-form drafts, images and verdicts in the ignored `content/`. CI validates the Git index.

## Cyberpunk four-pillar packets

Start with the [canonical Cyberpunk packet queue](https://github.com/luismlorenzana/uma-cyberpunk/blob/main/docs/handoff/README.md#four-pillar-art-and-story-queue) and [shared delivery contract](https://github.com/luismlorenzana/uma-cyberpunk/blob/main/docs/design/campaign-art-delivery.md). The story work begins with Pillar 1's four splash scenes.

Use the current Campaign Edition book and the canonical packet queue. Keep cast, scripts, pictures and verdicts in the private authoring workspace.
