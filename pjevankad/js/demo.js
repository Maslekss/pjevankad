// Built-in playlist so the game works without an API key: [videoId, artist, title, year]
export const DEMO = [
 ['dQw4w9WgXcQ','Rick Astley','Never Gonna Give You Up',1987],['djV11Xbc914','a-ha','Take On Me',1985],
 ['fJ9rUzIMcZQ','Queen','Bohemian Rhapsody',1975],['Zi_XLOBDo_Y','Michael Jackson','Billie Jean',1982],
 ['hTWKbfoikeg','Nirvana','Smells Like Teen Spirit',1991],['9bZkp7q19f0','PSY','Gangnam Style',2012],
 ['kJQP7kiw5Fk','Luis Fonsi','Despacito',2017],['JGwWNGJdvx8','Ed Sheeran','Shape of You',2017],
 ['OPf0YbXqDm0','Mark Ronson','Uptown Funk',2014],['FTQbiNvZqaY','Toto','Africa',1982],
 ['C-u5WLJ9Yk4','Britney Spears','...Baby One More Time',1998],['_Yhyp-_hX2s','Eminem','Lose Yourself',2002],
 ['rYEDA3JcQqw','Adele','Rolling in the Deep',2010],['1w7OgIMMRc4',"Guns N' Roses","Sweet Child O' Mine",1987]
].map(([id, artist, title, year]) => ({ id, artist, title, year }));
