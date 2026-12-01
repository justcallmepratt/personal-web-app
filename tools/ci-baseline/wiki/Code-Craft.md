# Code craft

## Rules

1. **Remove the special case instead of handling it.** Code with fewer branches has fewer bugs.
2. **Get the data structures right first.** The code that follows from good data is short.
3. **Write for the reader.** Names say what, comments say why, and functions do one thing.
4. **Make the change easy, then make the easy change.** Refactor first, in its own commit.
5. **Simple before clever:** brute force first, and optimise where measurement says so.
6. **Deep modules:** a small interface that hides a lot of work beats many thin layers.
7. **Duplication is cheaper than the wrong abstraction.** Wait for the third copy.

## Good taste: Linus Torvalds

In his 2016 TED interview, Torvalds compared two ways to remove an entry from a singly
linked list. The first treats the head as a special case:

```c
void remove_list_entry(struct list *list, struct entry *entry)
{
	struct entry *prev = NULL, *walk = list->head;

	while (walk != entry) {
		prev = walk;
		walk = walk->next;
	}
	if (!prev)
		list->head = entry->next;   /* special case: removing the first entry */
	else
		prev->next = entry->next;
}
```

The second points at *the pointer to update*. The head is no longer special:

```c
void remove_list_entry(struct list *list, struct entry *entry)
{
	struct entry **indirect = &list->head;

	while (*indirect != entry)
		indirect = &(*indirect)->next;
	*indirect = entry->next;
}
```

He calls the second version "good taste" *(paraphrase)*: seeing the problem so that the
edge case disappears. The same move works in any language. In TypeScript, a sentinel or
a reducer often removes an `if (first)` branch:

```ts
// Special case: first element
let out = ''
items.forEach((item, i) => { out += (i === 0 ? '' : ', ') + item })

// No special case
const out = items.join(', ')
```

## Data first

> "Bad programmers worry about the code. Good programmers worry about data structures and
> their relationships." Linus Torvalds, git mailing list, 2006.

> "Data dominates. If you've chosen the right data structures and organized things well,
> the algorithms will almost always be self-evident." Rob Pike, *Notes on Programming in C*, rule 5.

Example: a rate limiter that keeps "a list of timestamps per IP" needs sweeping, locking
and bounds. "A counter per IP per window, with a time-to-live" in Redis or Postgres needs
none of that.

## Write for humans

> "Any fool can write code that a computer can understand. Good programmers write code
> that humans can understand." Martin Fowler, *Refactoring* (1999).

> "Everyone knows that debugging is twice as hard as writing a program in the first place.
> So if you're as clever as you can be when you write it, how will you ever debug it?"
> Brian Kernighan, *The Elements of Programming Style*.

- **Comments say why,** because the code already says what. "Jakarta Mail waits forever by
  default" is a good comment. "Set the timeout" is not.
- **Names carry units and meaning:** `timeoutMs`, `windowSeconds`, `isRetryable`.
- **Functions fit on a screen.** The kernel's coding style guide says a function should do
  one thing and do it well, and that indentation deeper than three levels means you should
  fix your program *(paraphrase)*.

## Change in two steps: Kent Beck

> "For each desired change, make the change easy (warning: this may be hard), then make the
> easy change." Kent Beck, 2012.

In history, this is two commits. First `refactor: extract the mail sender`, with no
behaviour change and tests unchanged. Then `feat: send mail outside the transaction`, a
small diff that reads easily. [Git and commits](Git-and-Commits.md) explains why the split
matters for `revert` and `bisect`.

## Refactoring: Martin Fowler

Refactoring changes structure without changing behaviour, in small steps, with tests green
after each step. The catalogue names the moves (Extract Function, Inline Variable, Replace
Conditional with Polymorphism, ...) so a commit can say exactly what it did. Code smells
signal where to look: Long Function, Large Class, Feature Envy, Shotgun Surgery. A
550-line React component is a Large Class.

## Simple first

> "When in doubt, use brute force." Ken Thompson.

> "Premature optimization is the root of all evil." Donald Knuth (1974). The full sentence
> starts "We should forget about small efficiencies, say about 97% of the time".

Measure before optimising, and keep the measurement as a benchmark or a test.

## Deep modules: John Ousterhout

*A Philosophy of Software Design* argues that a module's value is how much it hides
relative to how much it asks callers to know. Unix file I/O is the classic deep module:
five calls (`open`, `read`, `write`, `lseek`, `close`) hide disks, caches and permissions.
A shallow module, such as a class that only forwards to another, adds interface without
hiding anything.

## The wrong abstraction: Sandi Metz

> "Duplication is far cheaper than the wrong abstraction." Sandi Metz, 2016.

If a shared function keeps gaining flags for each new caller, inline it back into the
callers and let the real pattern emerge.

## Unix philosophy: Doug McIlroy *(paraphrase)*

Write programs that do one thing and do it well. Write programs to work together. Write
programs that handle text streams, because that is a universal interface. The `ci-baseline`
CLI follows this: three commands, text output, exit codes, `--json` for machines.
