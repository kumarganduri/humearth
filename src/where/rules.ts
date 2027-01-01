// What /where and the front door need from the news reader: its rules, not its page. Asking for the reader itself (a dynamic
// import) kept every word of it, the page's own text included, in a file /read had to load too.
export { checkedAmong, claimsLike } from '../answers/read';
