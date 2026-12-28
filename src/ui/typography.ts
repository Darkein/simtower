const NO_BREAK_SPACE = '\u00a0'

/** French spacing: numbers stay with their unit, and double signs with the word before. */
const withFineSpaces = (text: string) =>
  text
    .replace(/(\d) (?=\d{3}(\D|$))/g, `$1${NO_BREAK_SPACE}`)
    .replace(/ ([:%€»!?;])/g, `${NO_BREAK_SPACE}$1`)
    .replace(/« /g, `«${NO_BREAK_SPACE}`)
    .replace(/(étages?|sous-sols?|jour) (\d)/gi, `$1${NO_BREAK_SPACE}$2`)
    .replace(/(\d) (h|min|jours?|étages?)(?![\p{L}])/gu, `$1${NO_BREAK_SPACE}$2`)

/** Cuts « 5e étoile » into ['5', 'e', ' étoile']: every second piece is raised. */
export const splitOrdinals = (text: string) => withFineSpaces(text).split(/(?<=\b\d+)(er|e)(?![\p{L}\d])/u)
