import { assert } from "../utils/assert";
import { defineSuite } from "../utils/harness";
import { createFakeQueue } from "../fakes";

interface Event {
  id: string;
  topic: string;
  payload: unknown;
  timestamp: number;
}

export const eventBusSuite = defineSuite("event-bus:core", (t) => {
  t.test("preserves publish order per topic", async () => {
    const queue = createFakeQueue<Event>();
    for (let i = 0; i < 5; i++) {
      await queue.enqueue({ id: `e${i}`, topic: "workflow", payload: i, timestamp: i });
    }
    const drained: Event[] = [];
    for (let i = 0; i < 5; i++) {
      const e = await queue.dequeue();
      if (e) drained.push(e);
    }
    assert.deepEqual(drained.map((e) => e.payload), [0, 1, 2, 3, 4]);
  });

  t.test("dead-letter captures poison events", async () => {
    const queue = createFakeQueue<Event>();
    const poison: Event = { id: "x", topic: "t", payload: null, timestamp: 0 };
    await queue.deadLetter(poison);
    assert.equal(queue.inspect().dead.length, 1);
  });

  t.test("deduplication by event id", async () => {
    const seen = new Set<string>();
    const events: Event[] = [
      { id: "a", topic: "t", payload: 1, timestamp: 0 },
      { id: "a", topic: "t", payload: 1, timestamp: 0 },
      { id: "b", topic: "t", payload: 2, timestamp: 1 },
    ];
    const unique = events.filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)));
    assert.equal(unique.length, 2);
  });
});
