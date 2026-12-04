/** LIKE検索で特別な意味を持つ文字(% _ \)を、ふつうの文字として探せるようにする */
export const escapeLike = (value: string) => value.replace(/[\\%_]/g, (char) => `\\${char}`);
