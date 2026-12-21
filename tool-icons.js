// Flat versions of the four sprite tools for the dock. Keep the larger
// in-scene sprites for the cursor, where the materials match the salon.
const symbols=[
  `<path fill="#d58a32" d="M26 9h9v13h-9z"/>
   <path fill="#ee9b37" d="M12 9Q14 4 23 4H38Q43 4 43 10V12H21L15 14Q10 14 12 9"/>
   <rect fill="#d47837" x="21" y="15" width="20" height="10" rx="4"/>
   <path fill="#ed9c37" d="M14 35Q14 21 27 21H35Q48 21 48 35V49Q48 59 39 59H23Q14 59 14 49Z"/>
   <rect fill="#ffcb59" x="14" y="22" width="31" height="34" rx="10"/>
   <g fill="#fff9e9"><path d="M24 46Q21 43 27 38Q31 35 35 39Q41 45 36 47Q33 48 30 46Q26 48 24 46"/>
   <circle cx="22" cy="37" r="2.6"/><circle cx="27" cy="33" r="2.6"/><circle cx="33" cy="33" r="2.6"/><circle cx="38" cy="37" r="2.6"/></g>
   <g fill="#e1f5ff" stroke="#94bace" stroke-width="1.6"><circle cx="47" cy="24" r="6"/><circle cx="54" cy="16" r="4"/><circle cx="47" cy="9" r="2.4"/></g>`,
  `<g transform="rotate(23 31 31)">
    <path d="M27 17Q39 14 46 27L58 45" fill="none" stroke="#347f76" stroke-width="13"/>
    <path d="M27 16Q39 15 45 27L56 44" fill="none" stroke="#68c5b2" stroke-width="10"/>
    <path fill="#5cc2a6" d="M6 26Q8 9 23 9T40 26Z"/>
    <rect fill="#387e79" x="4" y="23" width="38" height="8" rx="4"/>
    <path stroke="#5fcbd7" stroke-width="3" d="M10 35L7 45M6 50V52M18 35L16 53M26 35L27 46M27 51L28 57M34 35L38 50"/>
   </g>`,
  `<g transform="rotate(33 32 32)">
    <rect fill="#417f67" x="25" y="29" width="14" height="33" rx="7"/>
    <rect fill="#80be8e" x="25" y="29" width="11" height="31" rx="5.5"/>
    <circle fill="#46725d" cx="32" cy="54" r="2.4"/>
    <ellipse fill="#569a75" cx="32" cy="23" rx="17" ry="21"/>
    <ellipse fill="#d79d61" cx="31" cy="20" rx="16" ry="19"/>
    <ellipse fill="#ffde9b" cx="31" cy="18" rx="15" ry="17"/>
    <path stroke="#bd834d" stroke-width="3" stroke-dasharray=".4 6" d="M22 12V27M28 7V30M34 7V30M40 12V27"/>
   </g>`,
  `<g transform="rotate(23 32 32)">
    <path fill="#666077" d="M18 10H46V20H18Z"/>
    <path stroke="#777587" stroke-width="3" d="M20 5V12M25 5V12M30 5V12M35 5V12M40 5V12M45 5V12"/>
    <path fill="#8563b4" d="M16 14H48V24Q43 31 43 47Q43 60 32 60T21 47Q21 31 16 24Z"/>
    <path fill="#b898e6" d="M16 14H45V23Q39 34 39 47Q39 57 30 57Q21 57 21 47Q21 31 16 24Z"/>
    <rect fill="#8260ac" x="24" y="25" width="14" height="19" rx="7"/>
    <rect fill="#ffdc9d" x="26" y="26" width="10" height="14" rx="5"/>
    <circle cx="31" cy="49" r="2" fill="#97f4d6"/>
   </g>`
];
export const dockIcons=symbols.map(body=>
  '<svg class="tool bottle" aria-hidden="true" viewBox="0 0 64 64">'+body+'</svg>');
