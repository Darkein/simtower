import { parseMaps } from './maps.ts'

/** What people wear on the torso, by view. Numbers: column and row in the grid of the torso. behind: painted before the body.
 * 7 8 9: cloth. A M K: metal and leather. */
export const WORN = parseMaps(`
@baby.quarter 2 2
.HHHH
.HSSH
.SSSs
777777
7777778
7777778
.77788
@baby.side 3 2
.HHH
.HHS
.HSSs
77777
77778
77778
.788
@baby.front 6 2
.HHHHH
.HSSSH
..SSS
7777777
7777777
7777778
.77788
@baby.back 5 1
77.....77
.77...77
..77.77
...777
..77.77
.77...77
77.....77
@belly.quarter 2 4
...12
..122
.1222
12222
12222
12222
12222
.1222
.1222
..122
@belly.side 2 4
....1
...12
..122
.1222
.1222
.1222
.1222
..122
..122
...12
@backpack.quarter 13 2 behind
777
7777
7777
7778
7778
7778
7778
7788
888
@backpack.side 13 1
.77
7777
77778
77778
77778
77778
77778
77778
88888
.888
@backpack.front 6 1
8.....8
8.....8
8.....8
8.....8
8.....8
8.....8
8.....8
@backpack.back 5 1
.7777777
777777778
777777778
788888888
777777778
777777778
777777778
788888888
777777778
777777778
.8888888
@scarf.quarter 5 0
.777778
77777778
..7778
...778
...778
...778
...778
...778
...888
@scarf.side 6 0
.777778
7777778
.778
.778
.778
.778
.778
.888
@scarf.front 6 0
.77777
7777778
..7778
...778
...778
...778
...778
...888
@scarf.back 6 0
7777778
7777778
@headphones.quarter 5 0
.AA.AAA
.KA..KA
.AA..AA
@headphones.side 7 0
.AAKA
..AAA
@headphones.front 6 0
AA...AA
KA...AK
AA...AA
@headphones.back 6 0
AAAAAA
@bowTie.quarter 7 1
AAA
A.A
@bowTie.side 7 0
.AA
AA
@bowTie.front 8 1
AAA
A.A
@buttons.quarter 7 3
A..A


A..A


A..A
@buttons.side 7 3
.A


.A


.A
@buttons.front 7 3
A...A


A...A


A...A
@pearls.quarter 7 1
A..A
.AA
@pearls.side 7 1
.A
A
@pearls.front 7 1
A...A
.AAA
@camera.quarter 6 1
.K..K
..K.K
..KK
.KKKK
.KAAK
.KKKK
@camera.side 5 2
...K
..K
.KK
KKK
AKK
KKK
@camera.front 7 1
K...K
K...K
.K.K
.KKKK
.KAAK
.KKKK
@camera.back 6 0
K.....K
@toolBelt.quarter 11 13
KKKK
.KMK
.KKK
..K
@toolBelt.side 9 13
KKKK
.KMK
.KKK
@toolBelt.front 11 13
KKKK
.KMK
.KKK
@toolBelt.back 4 13
KKKK
.KMK
.KKK
@keys.quarter 6 13
AA
MAM
M.M
M
@keys.side 7 13
AA
MAM
M.M
@keys.front 5 13
AA
MAM
M.M
M
@braces.quarter 6 1
A....A
A....A
A....A
A....A
A....A
A....A
A....A
A....A
A....A
A....A
A....A
.A...A
.A...A
@braces.side 9 1
.A
A
A
A
A
A
A
A
A
A
A
A
A
@braces.front 6 1
.A...A
.A...A
.A...A
.A...A
.A...A
.A...A
.A...A
.A...A
.A...A
.A...A
.A...A
.A...A
.A...A
@braces.back 6 1
A.....A
.A...A
.A...A
..A.A
...A
...A
...A
..A.A
..A.A
.A...A
.A...A
.A...A
.A...A
@piggyback.quarter 11 -5 behind
...HHHH
..HHHHHh
..SeSeSh
..SSSSSh
...SSSs
...2222
..222223
SSS22223
SSS22223
..222223
..222223
..555555
.555556
LL55.
LL
OO
@piggyback.side 11 -5 behind
...HHHH
..HHHHHh
..SeSHHh
.SSSShh
..SSss
..2222
.222223
SSS2223
SSS2223
.222223
.222223
.555556
555556
LL55
LL
OO
@piggyback.front 11 -7 behind
..HHHH
.HHHHHh
.SeSSeh
.SSSSSh
..SSSs
.22222
2222222
@piggyback.back 5 -6
..HHHHH
.HHHHHHh
.HHHHHHh
.HHHHHhh
..HHhhh
...SSs
.2222223
SS22222SS
SS22222SS
.2222223
.2222223
.2222223
555555556
555.5.556
LL.....LL
LL.....LL
OO.....OO
@fur.quarter 4 0
.777.777.
7777777777
77877777877
7877.777788
.7..7787778
....78.778
.....7..77
@fur.side 6 0
.777777
77777778
78777778
7.777778
...7788
...778
@fur.front 4 0
.777.7777
77777777777
78777777787
7877...7788
.77.....77
.78.....78
..7.....7
@fur.back 4 0
.7777777
77777777777
77877787778
78777777788
.777877788
..7788788
`)

/** What hands hold or push. Numbers: from the hand to the top left corner. onFloor: stands on the floor, wherever the hand is. */
export const OBJECTS = parseMaps(`
@briefcase -4 0
..AAAA
..A..A
77777777
77777778
77777778
77A77778
77777778
88888888
@handbag -2 0
.777
.7.7
.7.7
77777
777778
77A778
777778
.8888
@tote -2 0
.7.7
.7.7
777778
777778
777778
777778
777778
888888
@basket -4 0
.....77
...7..7.
..7..c.7
.c7cc..7
c77777777
.7878787
.7787878
..888888
@toolbox -4 0
..MMMM
..M..M
AAAAAAAA
AAAAAAAa
aaaMMaaa
AAAAAAAa
AAAAAAAa
@notebook -3 -3
BBBB
BbbB
BbbB
BBBB
@spanner -2 -3
M.M
MMM
.M
.M
.M
@screwdriver -3 -1
MMAA
@hammer -3 -4
MMMM
MMMM
.77
.77
.77
@chisel -3 -1
MM77
@dumbbell -3 -1
KK...KK
KKMMMKK
KK...KK
@cup -1 -2
CCc
CCc
.Cc
@cupRaised 0 0
CCc
CCc
.Cc
@fork 0 -2
.m
.m
m
@remote -2 0
KKK
@brush -4 -1
OO
..77
@brushRaised -3 -3
O
.O
..7
...7
@palette -3 0
..A..W
7777777
77777777
.888888
@book -6 -4
.WWW.WWW
WWWWwWWWW
WWWWwWWWW
WWWWwWWWW
.WWWwWWW
.AAAAAAA
@bookTurning -6 -5
.....W
.WWWWW.W
WWWWWWWWW
WWWWwWWWW
WWWWwWWWW
.WWWwWWW
.AAAAAAA
@bookTurned -6 -4
.WW...WW
WWWW.WWWW
WWWWWWWWW
WWWWWWWWW
.WWWWWWW
.AAAAAAA
@closedBook -1 -4
AAA
AAA
AAA
AAA
@newspaper -7 -5
BBBBBBBBB
BbbBBbbbB
BBBBBBBBB
BbbbBbbBB
BbbBBbbbB
BbbbBBBBB
BBBBBBBBB
@tray 0 0
.RRR
.RRR..CC
..M...CC
.MMM..CC
WWWWWWWWWWW
.wwwwwwwww
@item -3 -3
AAAA
AAAa
AAAa
@pan -8 -1
.....
MMMMMKKK
MMMMM
.MMM
@cart -20 -4 onFloor
BBBBBB..CCCC......
BbBBbB..CCCC......
BBBBBB.CCCCCC.R...
bbbbbb.cccccc.R...MM
MMMMMMMMMMMMMMMMMMM
MXXXXXXXXXXXXXXXXM
MXXXXXXXXXXXXXXXXM
MXXXXXXXXXXXXXXXXM
MXXXXXXXXXXXXXXXXM
MXXXXXXXXXXXXXXXXM
MxxxxxxxxxxxxxxxxM
MMMMMMMMMMMMMMMMMM
MBBBBBBBBBBBBBBBBM
MbbbbbbbbbbbbbbbbM
MBBBBBBBBBBBBBBBBM
MbbbbbbbbbbbbbbbbM
MBBBBBBBBBBBBBBBBM
MbbbbbbbbbbbbbbbbM
MBBBBBBBBBBBBBBBBM
MbbbbbbbbbbbbbbbbM
MMMMMMMMMMMMMMMMMM
MXXXXXXXXXXXXXXXXM
MXXXXXXXXXXXXXXXXM
MXXXXXXXXXXXXXXXXM
MXXXXXXXXXXXXXXXXM
MXXXXXXXXXXXXXXXXM
MXXXXXXXXXXXXXXXXM
MxxxxxxxxxxxxxxxxM
MMMMMMMMMMMMMMMMMM
..KK..........KK
..KK..........KK
`)

/** The parts of the wheelchair. */
export const WHEELCHAIR = parseMaps(`
@back
.........MM
........MM
........M
........K
.......KK
.......KK
.......KK
.......KK
.......KK
KKKKKKKKK
KKKKKKKK
@wheel1
....MMMMM
..MM.m.mMM
.MM..m.m.MM
.M.m..m..mM
M...m.m.m.M
Mmm..MMM.mM
M...mMMMm.M
Mmm..MMM.mM
M...m.m.m.M
.M.m..m..mM
.MM..m.m.MM
..MM.m.mMM
....MMMMM
@wheel2
....MMMMM
..MMm.m.MM
.MM..m..mMM
.Mm..m.m..M
M..m.m.m..M
M...MMM.mmM
Mmmm.MMMm.M
M..m.MMM..M
M...m.m.m.M
.M.m..m..mM
.MMm..m..MM
..MM..m.MM
....MMMMM
@footrest
....K
....K
...KK
...K
MMMMM
`)
