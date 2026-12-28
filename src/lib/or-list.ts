const format = new Intl.ListFormat('en-GB', { type: 'disjunction' });

/** "5, 10 or 15", for lists inside a sentence. */
export const orList = (items: (string | number)[]) =>
  format.format(items.map(String));
