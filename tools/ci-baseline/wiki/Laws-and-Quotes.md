# Laws and quotes

Short, attributed and widely cited. Quotes are word for word only where the wording is well
established; the rest are marked *(paraphrase)*. Check each in [Sources](Sources.md).

## Laws

| Law | Statement | Use it for |
|---|---|---|
| **Conway's law** (Melvin Conway, 1968) | "Any organization that designs a system (defined broadly) will produce a design whose structure is a copy of the organization's communication structure." | Service boundaries follow team boundaries; design both together |
| **Gall's law** (John Gall, *Systemantics*, 1975) | "A complex system that works is invariably found to have evolved from a simple system that worked." | Start with the monolith, the one-call agent, the single query |
| **Hyrum's law** (Hyrum Wright) | "With a sufficient number of users of an API, it does not matter what you promise in the contract: all observable behaviors of your system will be depended on by somebody." | Treat observable behaviour as contract |
| **Postel's law** (RFC 761, 1980) | "Be conservative in what you do, be liberal in what you accept from others." | Accept unknown fields; reject invalid input |
| **Brooks's law** (Fred Brooks, *The Mythical Man-Month*, 1975) | "Adding manpower to a late software project makes it later." | Fix scope, not headcount |
| **Hofstadter's law** (Douglas Hofstadter) | "It always takes longer than you expect, even when you take into account Hofstadter's Law." | Estimates |
| **Goodhart's law** (paraphrase, after Marilyn Strathern) | When a measure becomes a target, it ceases to be a good measure. | Coverage targets, DORA as goals, eval scores |
| **Kernighan's law** | "Debugging is twice as hard as writing the code in the first place." *(paraphrase of the quote below)* | Prefer clear code to clever code |
| **Linus's law** (Eric S. Raymond, *The Cathedral and the Bazaar*) | "Given enough eyeballs, all bugs are shallow." | Open review; note it assumes the eyeballs are actually looking |
| **Law of Demeter** | Talk only to your immediate collaborators *(paraphrase)* | Coupling |

## Quotes by topic

**Code**
- "Talk is cheap. Show me the code." Linus Torvalds, 2000.
- "Bad programmers worry about the code. Good programmers worry about data structures and
  their relationships." Linus Torvalds, 2006.
- "Any fool can write code that a computer can understand. Good programmers write code that
  humans can understand." Martin Fowler.
- "Data dominates." Rob Pike, rule 5.
- "When in doubt, use brute force." Ken Thompson.
- "Make it work, make it right, make it fast." Attributed to Kent Beck.
- "For each desired change, make the change easy (warning: this may be hard), then make the
  easy change." Kent Beck.
- "Duplication is far cheaper than the wrong abstraction." Sandi Metz.
- "Simplicity is prerequisite for reliability." Edsger W. Dijkstra.
- "Everyone knows that debugging is twice as hard as writing a program in the first place.
  So if you're as clever as you can be when you write it, how will you ever debug it?"
  Brian Kernighan.
- "Premature optimization is the root of all evil." Donald Knuth.

**Delivery**
- "If it hurts, do it more often." Martin Fowler.
- "We do not break userspace!" Linus Torvalds, 2012.

**Systems**
- "A distributed system is one in which the failure of a computer you didn't even know
  existed can render your own computer unusable." Leslie Lamport.
- "Everything fails, all the time." Werner Vogels.
- "Hope is not a strategy." The Google SRE book.

**Testing**
- "Program testing can be used to show the presence of bugs, but never to show their
  absence!" Edsger W. Dijkstra.
