import { parseMaps } from './maps.ts'

/** Whole heads, 10 rows with the neck: the crown on row 0, the eyes on row 4, the left of the neck in column 7.
 * G H h: hair, from the lit edge to the shadow. S s: skin. e: eye. n: nose. A: jewel.
 * The number is the row of the bottom of the neck, when it is not the ninth. */
export const HAIR = parseMaps(`
@short.quarter
.......GHHH
.....GHHHHHH
.....HHHHHHHh
.....HSSSHHHh
.....SeSeSSHh
.....SSnSSSHh
.....SSSSSshh
......SSSSs
.......SSs
.......SSs
@short.side
.......GHHH
.....GHHHHHH
.....HHHHHHHh
.....SSSHHHHh
.....SeSHHHhh
....SSSSsHhh
.....SSSshh
.....SSSss
......SSss
.......Sss
@short.front
.......GHHH
.....GHHHHHH
....GHHHHHHHh
....HSSSSSSHh
....HSeSSeSHh
.....SSSSSSh
.....SSSSSSs
......SSSSs
.......SSs
.......SSs
@short.back
.......GHHH
.....GHHHHHH
....GHHHHHHHh
....HHHHHHHHh
....HHHHHHHhh
.....HHHHHHhh
.....HHHHHhh
......hhhhh
.......SSs
.......SSs
@receding.quarter
.......GHHH
.....SGHHHHH
.....SSHHHHHh
.....SSSSHHHh
.....SeSeSSHh
.....SSnSSSHh
.....SSSSSshh
......SSSSs
.......SSs
.......SSs
@receding.side
.......GHHH
.....SGHHHHh
.....SSHHHHHh
.....SSSSHHHh
.....SeSSHHhh
....SSSSsHhh
.....SSSshh
.....SSSss
......SSss
.......Sss
@receding.front
.......SSSS
.....HSSSSSH
....GHSSSSSHh
....HSSSSSSHh
....HSeSSeSHh
.....SSSSSSh
.....SSSSSSs
......SSSSs
.......SSs
.......SSs
@quiff.quarter
.....GGGHHH
....GHHHHHHH
.....HHHHHHHh
.....HSSSSHHh
.....SeSeSSHh
.....SSnSSShh
.....SSSSSsh
......SSSSs
.......SSs
.......SSs
@quiff.side
.....GGHHH
....GHHHHHH
.....HHHHHHHh
.....SSSHHHhh
.....SeSShhh
....SSSSshh
.....SSSsh
.....SSSss
......SSss
.......Sss
@quiff.front
.....GGHHHH
....GHHHHHHH
....HHHHHHHHh
....hSSSSSSHh
....hSeSSeSh
.....SSSSSSh
.....SSSSSSs
......SSSSs
.......SSs
.......SSs
@bob.quarter
.......GHHH
.....GHHHHHH
....GHHHHHHHh
....HHHHHHHHHh
....HSeSeSHHHh
....HSSnSSHHHh
....HSSSSSHHhh
.....hSSSShhh
.......SSs
.......SSs
@bob.side
.......GHHH
.....GHHHHHH
.....HHHHHHHHh
.....HHHHHHHHh
.....SeHHHHHHh
....SSSHHHHHhh
.....SSHHHHHhh
.....SSShhhh
......SSss
.......Sss
@bob.front
.......GHHH
.....GHHHHHH
....GHHHHHHHh
....HHHHHHHHHh
....HSeSSeSHHh
....HSSSSSSHHh
....HSSSSSSHhh
....hhSSSShhh
.......SSs
.......SSs
@bob.back
.......GHHH
.....GHHHHHH
....GHHHHHHHh
....HHHHHHHHHh
....HHHHHHHHHh
....HHHHHHHHhh
....HHHHHHHHhh
....hhhhhhhhh
.......SSs
.......SSs
@sleekBob.quarter
......GGHHH
.....GHHHHHH
.....HHHHHHHh
.....HHSSSHHHh
.....SeSeSHHHh
.....SSnSSHHHHh
.....SSSSSHHHHh
......SSSsHHhh
.......SSs.h
.......SSs
@sleekBob.side
......GGHHH
.....GHHHHHH
.....HHHHHHHHh
.....SSHHHHHHh
.....SeSHHHHHh
....SSSSHHHHHhh
.....SSSHHHHhh
.....SSShHHh
......SSss
.......Sss
@sleekBob.front
.......GHHH
.....GGHHHHH
....GHHHHHHHh
....HHSSSSHHHh
....HSeSSeSHHh
....HSSSSSSHHh
....HSSSSSSHHh
....HHSSSSHHhh
.......SSs
.......SSs
@long.quarter 9
.......GHHH
.....GHHHHHH
.....HHHHHHHh
.....HSSSSHHHh
.....SeSeSSHHh
.....SSnSSSHHh
.....SSSSSsHHHh
......SSSSsHHhh
.......SSsHHHhh
.......SSs.HHhh
...........HHhh
...........HHh
............hh
@long.side 9
.......GHHH
.....GHHHHHH
.....HHHHHHHHh
.....SSHHHHHHh
.....SeSHHHHHh
....SSSSHHHHHhh
.....SSSsHHHHhh
.....SSSsHHHHhh
......SSssHHHhh
.......SssHHHhh
.........HHHHhh
..........HHHh
...........hh
@long.front 9
.......GHHH
.....GHHHHHH
....GHHHHHHHh
....HHSSSSHHHh
....HSeSSeSHHh
....HSSSSSSHHh
....HSSSSSSHHh
....HHSSSSHHhh
....HH.SSs.Hhh
....Hh.SSs.Hhh
....h.......hh
@long.back 9
.......GHHH
.....GHHHHHH
....GHHHHHHHh
....HHHHHHHHHh
....HHHHHHHHHh
....HHHHHHHHHh
....HHHHHHHHhh
....HHHHHHHHhh
....HHHHHHHHhh
....HHHHHHHHhh
.....HHHHHHhh
......HHHhhh
.......hhh
@ponytail.quarter
.......GHHH
.....GHHHHHH
.....HHHHHHHh
.....HSSSSHHHh
.....SeSeSSHHhh
.....SSnSSSHHhhh
.....SSSSSsHhhhh
......SSSSs.hh
.......SSs
.......SSs
@ponytail.side
.......GHHH
.....GHHHHHH
.....HHHHHHHhh
.....SSSHHHHhhh
.....SeSHHHhhhhh
....SSSSsHHh.hhh
.....SSSsHh...h
.....SSSss
......SSss
.......Sss
@ponytail.front
.......GHHH
.....GHHHHHH
....GHHHHHHHh
....HHSSSSHHh
....HSeSSeSHh
.....SSSSSShhh
.....SSSSSSs.h
......SSSSs
.......SSs
.......SSs
@ponytail.back
.......GHHH
.....GHHHHHH
....GHHHHHHHh
....HHHHHHHHh
....HHHGHHHhh
.....HHHHhhh
......hHHh
.......HHh
.......SHs
.......Shs
@lowBun.quarter
.......GHHH
.....GHHHHHH
.....HHHHHHHh
.....HSSSSHHHhh
.....SeSeSSHhhhh
.....SSnSSSHhhhh
.....SSSSSsHhh
......SSSSs
.......SSs
.......SSs
@lowBun.side
.......GHHH
.....GHHHHHH
.....HHHHHHHh
.....SSSHHHHhhh
.....SeSHHHHhhhh
....SSSSsHHhhhhh
.....SSSshhhhh
.....SSSss
......SSss
.......Sss
@lowBun.front
.......GHHH
.....GHHHHHH
....GHHHHHHHh
....HHSSSSHHh
....HSeSSeSHh
.....SSSSSSh
.....SSSSSSs
......SSSSs
.......SSs
.......SSs
@lowBun.back
.......GHHH
.....GHHHHHH
....GHHHHHHHh
....HHHHHHHHh
....HHHGHHHhh
.....HHHHHhhh
.....hHHHHhh
......hhhhh
.......SSs
.......SSs
@topBun.quarter 11
.........HHh
.........HHhh
........GHHh
.....GHHHHHH
.....HHHHHHHh
.....HSSSSHHh
.....SeSeSSHh
.....SSnSSSHh
.....SSSSSsh
......SSSSs
.......SSs
.......SSs
@topBun.side 11
.........HHh
.........HHhh
........GHHh
.....GHHHHHH
.....HHHHHHHh
.....SSSHHHHh
.....SeSHHHhh
....SSSSsHhh
.....SSSsh
.....SSSss
......SSss
.......Sss
@topBun.front 11
.......HHHh
.......HHHh
.......GHHh
.....GHHHHHH
....GHHHHHHHh
....HSSSSSSHh
....HSeSSeSHh
.....SSSSSSh
.....SSSSSSs
......SSSSs
.......SSs
.......SSs
@topBun.back 11
.......HHHh
.......HHHh
.......GHHh
.....GHHHHHH
....GHHHHHHHh
....HHHHHHHHh
....HHHHHHHhh
.....HHHHHhh
.....hHHHhh
......SSSSs
.......SSs
.......SSs
@curls.quarter
.......HHhHH
.....GHHHHHHH
.....GHHHHHHHh
.....HSSSHHHHh
.....SeSeSSHHh
.....SSnSSSHHh
.....SSSSSshh
......SSSSs
.......SSs
.......SSs
@curls.side
.......HHhHH
.....GHHHHHHH
.....HHHHHHHHh
.....SSHHHHHHhh
.....SeSHHHHhh
....SSSSsHHhh
.....SSSshh
.....SSSss
......SSss
.......Sss
@curls.front
......HHhHH
....GHHHHHHHh
...GHHHHHHHHHh
...HHHSSSSHHHh
...HHSeSSeSHHh
....HSSSSSSHh
.....SSSSSSs
......SSSSs
.......SSs
.......SSs
@curls.back
......HHhHH
....GHHHHHHHh
...GHHHHHHHHHh
...HHHHHHHHHHh
...HHHHHHHHHhh
....HHHHHHHhh
.....HHHHhhh
......hhhhh
.......SSs
.......SSs
@tightCurls.quarter
.......GHGH
.....GHHGHHH
.....HHHHHHHh
.....HSSSSHHHh
.....SeSeSSHHh
.....SSnSSSHh
.....SSSSSsA
......SSSSs
.......SSs
.......SSs
@tightCurls.side
.......GHGH
.....GHHGHHH
.....HHHHHHHHh
.....SSHHHHHHh
.....SeSHHHhh
....SSSSsHhh
.....SSSsA
.....SSSss
......SSss
.......Sss
@tightCurls.front
.......GHGH
.....GHHGHHH
....GHHHHHHHh
....HHSSSSHHh
....HSeSSeSHh
.....SSSSSSh
....ASSSSSSsA
......SSSSs
.......SSs
.......SSs
@braids.quarter 9
.......GHHH
.....GHHHHHH
.....HHHhHHHh
.....HSSSHHHHh
.....SeSeSSHhh
.....SSnSSSHhHh
.....SSSSSshHhh
......SSSSs.hHh
.......SSs..HhH
.......SSs..hHh
............HhH
............hHh
.............AA
@braids.side 9
.......GHHH
.....GHHHHHH
.....HHHhHHHh
.....SSSHHhHHh
.....SeSHHHhhh
....SSSSsHhHhh
.....SSSshhHhH
.....SSSss.hHh
......SSss.HhH
.......Sss.hHh
...........HhH
...........hHh
............AA
@braids.front 9
.......GHHH
.....GHHHHHH
....GHHHhHHHh
....HHSSSSHHh
....HSeSSeSHh
....hSSSSSShHh
...HhSSSSSShHh
...hH.SSSSs.Hh
...Hh..SSs..hH
...hH..SSs..Hh
...AA.......AA
@braids.back 9
.......GHHH
.....GHHhHHH
....GHHHhHHHh
....HHHHhHHHh
....HHHHhHHhh
....hHHHhHhHh
...Hh.hHHh.hH
...hH.hhhh.Hh
...Hh..SSs.hH
...hH..SSs.Hh
...AA......AA
@looseTail.quarter 9
.......GHHH
.....GHHHHHH
.....HHHHHHHh
.....HHSSSHHHh
.....SeSeSSHHh
.....SSnSSSHhh
.....SSSSSshhh
......SSSSs.hh
.......SSs..hh
.......SSs.hhh
...........hh
@looseTail.side 9
.......GHHH
.....GHHHHHH
.....HHHHHHHHh
.....SSHHHHHHh
.....SeSHHHHhh
....SSSSsHHhh
.....SSSshhh
.....SSSss.hh
......SSss.hhh
.......Sss..hh
............hh
@bald.quarter
.......SSSS
.....SSSSSSS
.....SSSSSSSs
.....SSSSSSSs
.....SeSeSSss
.....SSnSSSss
.....SSSSSss
......SSSSs
.......SSs
.......SSs
@bald.side
.......SSSS
.....SSSSSSs
.....SSSSSSSs
.....SSSSSSSs
.....SeSSSsss
....SSSSssss
.....SSSsss
.....SSSss
......SSss
.......Sss
@bald.front
.......SSSS
.....SSSSSSS
....SSSSSSSSs
....SSSSSSSSs
....sSeSSeSss
.....SSSSSSs
.....SSSSSSs
......SSSSs
.......SSs
.......SSs
@bald.back
.......SSSS
.....SSSSSSS
....SSSSSSSSs
....SSSSSSSSs
....SSSSSSSss
.....SSSSSss
.....SSSSsss
......sssss
.......SSs
.......SSs
@crown.quarter
.......SSSS
.....SSSSSSS
.....SSSSSSHh
.....SSSSSHHh
.....SeSeSHHh
.....SSnSSSHh
.....SSSSSsh
......SSSSs
.......SSs
.......SSs
@crown.side
.......SSSS
.....SSSSSSs
.....SSSSSSHh
.....SSSSHHHh
.....SeSSHHHh
....SSSSsHHh
.....SSSshh
.....SSSss
......SSss
.......Sss
@crown.front
.......SSSS
.....SSSSSSS
....HSSSSSSHh
....HSSSSSSHh
....HSeSSeSHh
.....SSSSSSh
.....SSSSSSs
......SSSSs
.......SSs
.......SSs
@crown.back
.......SSSS
.....SSSSSSS
....HSSSSSSHh
....HHSSSSHHh
....HHHHHHHhh
.....HHHHHhh
.....hhhhhh
......SSSss
.......SSs
.......SSs
`)

/** Laid over the hair, on the same grid. 7 8: cloth and its shadow. K: band. A M: metal. W w: linen.
 * The first number is how many rows stand above the crown. */
export const HATS = parseMaps(`
@panama.quarter
.......7778
......777778
......KKKKKK
....7777777888
@panama.side
.......7778
......777778
......KKKKKK
....7777777888
@panama.front
.......7778
......777778
......KKKKKK
....7777777888
@panama.back
.......7778
......777778
......KKKKKK
....7777777888
@wideBrim.quarter 1
.......7778
......777778
......KKKKKK
......777778
..77777777778888
@wideBrim.side 1
.......7778
......777778
......KKKKKK
......777778
..77777777778888
@wideBrim.front 1
.......7778
......777778
......KKKKKK
......777778
..77777777778888
@wideBrim.back 1
.......7778
......777778
......KKKKKK
......777778
..77777777778888
@cap.quarter
.......7778
.....7777777
.....77777778
...888877778
@cap.side
.......7778
.....7777777
.....77777778
..8888777778
@cap.front
.......7778
.....7777777
....777777778
....888888888
@cap.back
.......7778
.....7777777
....777777778
....777777778
@beret.quarter
......77777
....77777777
....777777788
.....88888888
@beret.side
......77777
....77777777
....777777788
.....8888888
@beret.front
......77777
....777777777
...7777777788
....88888888
@beret.back
......77777
....777777777
...7777777788
....88888888
@beanie.quarter
.......7777
.....7777777
.....77777778
.....88888888
@beanie.side
.......7777
.....7777777
.....77777778
.....88888888
@beanie.front
.......7777
.....7777777
....777777778
....888888888
@beanie.back
.......7777
.....7777777
....777777778
....888888888
@pillbox.quarter 1
.......7777
......777778
......777778
......AAAAAA
.....H
@pillbox.side 1
.......7777
......777778
......777778
......AAAAAA
.....H
@pillbox.front 1
.......7777
......777778
......777778
......AAAAAA
@pillbox.back 1
.......7777
......777778
......777778
......AAAAAA
@hardHat.quarter
.......7778
.....7777777
.....77777778
....8888888888
@hardHat.side
.......7778
.....7777777
.....77777778
...88888888888
@hardHat.front
.......7778
.....7777777
....777777778
...88888888888
@hardHat.back
.......7778
.....7777777
....777777778
...88888888888
@maidCap.quarter
.......WWWW
.....WWWWWWw
@maidCap.side
.......WWWW
.....WWWWWWw
@maidCap.front
.......WWWW
.....WWWWWWw
@maidCap.back
.......WWWW
.....WWWWWWw
@towel.quarter 1
.......7777
.....7777777
.....77777778
.....77777778
.....7....788
@towel.side 1
.......7777
.....7777777
.....777777788
.....777777788
........77788
@towel.front 1
.......7777
.....7777777
....777777778
....777777778
....7......8
@towel.back 1
.......7777
.....7777777
....777777778
....777777788
....777777788
.....7777788
.....777788
......888
@chefHat.quarter 5
......7777
.....7777778
....777777778
....777777788
.....7777788
.....7777788
.....7777788
.....7777788
.....88888888
@chefHat.side 5
......7777
.....7777778
....777777778
....777777788
.....7777788
.....7777788
.....7777788
.....7777788
.....88888888
@chefHat.front 5
......7777
.....7777778
....777777778
....777777788
.....7777788
.....7777788
.....7777788
.....7777788
.....8888888
@chefHat.back 5
......7777
.....7777778
....777777778
....777777788
.....7777788
.....7777788
.....7777788
.....7777788
.....8888888
@bucketHat.quarter
.......7778
.....7777777
.....77777778
....7788888888
@bucketHat.side
.......7778
.....7777777
.....77777778
....7788888888
@bucketHat.front
.......7778
.....7777777
....777777778
...78888888888
@bucketHat.back
.......7778
.....7777777
....777777778
...78888888888
@bowler.quarter 1
.......7777
......777778
.....77777778
.....KKKKKKKK
....7788888888
@bowler.side 1
.......7777
......777778
.....77777778
.....KKKKKKKK
...77888888888
@bowler.front 1
.......7777
......777778
.....77777778
.....KKKKKKKK
...77888888888
@bowler.back 1
.......7777
......777778
.....77777778
.....KKKKKKKK
...77888888888
@kerchief.quarter 1
........77.78
.........77
.....77777778
.....777A7778
.....87777788
@kerchief.side 1
........77.78
.........77
.....77777778
.....777A7778
........77788
@kerchief.front 1
.....77.78
......778
.....7777777
....777A77778
....87777778
@kerchief.back 1
.....77.78
......778
.....7777777
....777777778
....777777788
.....7777788
@turban.quarter 2
......7778
.....7777778
....777777778
....77A777788
....777777788
.....88777888
@turban.side 2
......7778
.....7777778
....777777778
....77A777788
....777777788
......8777888
@turban.front 2
......7778
.....7777778
....777777778
....777A77788
....777777788
....887777888
@turban.back 2
......7778
.....7777778
....777777778
....777777788
....777777788
....777777888
.....7777888
@bandana.quarter
.......7778
.....7777777
.....77777778
............887
.............8
@bandana.side
.......7778
.....7777777
.....77777778
............887
.............8
@bandana.front
.......7778
.....7777777
....777777778
@bandana.back
.......7778
.....7777777
....777777778
.....7777778
......7887
.......78
@headband.quarter



.....77777777
@headband.side


.....7
.....77777777
@headband.front



....777777777
@headband.back



....777777777
@headscarf.quarter 0 9
.......9777
.....97777778
....977777778
....7SSSS77778
....SeSeSS7778
....SSnSSS7778
....SSSSSs7778
....77SS777788
....97777788
....977777888
@headscarf.side 0 9
.......9777
.....97777778
.....777777778
.....7SS777778
.....SeS777778
....SSSS777788
.....SSS77778
.....77777788
.....9777788
....977777888
@headscarf.front 0 9
.......9777
.....97777778
....977777778
....77SSSS778
....7SeSSeS78
....7SSSSSS78
....77SSSS778
....77777788
....97777788
....977777888
@headscarf.back 0 9
.......9777
.....97777778
....977777778
....777777778
....777777778
....777777788
....777777788
....77777788
....97777788
....977777888
@glasses.quarter




.......K.KK
@glasses.side




.......KKK
@glasses.front




.....K.KK.K
@headlamp.quarter

......MM
.....7MM77778
@headlamp.side

....MM
....MM777778
@headlamp.front

.......MM
....777MM7778
@headlamp.back


....777777778
`)

/** Laid over the face, on the same grid. */
export const BEARDS = parseMaps(`
@short.quarter





.....H....H
.....HHHHHH
......HHHH
@short.side






.....hhH
.....hhhh
......hh
@short.front





.....H....H
.....HHHHHH
......HHHH
@long.quarter





.....H....H
.....HHHHHH
.....HHHHHh
......HHHh
.......Hh
@long.side





........H
.....HHHH
....HHHHH
.....HHHh
......Hh
@long.front





.....H....H
.....HHHHHH
.....HHHHHh
......HHHh
.......Hh
@moustache.quarter






.....HHHH
@moustache.side






....HHH
@moustache.front






......HHHH
@goatee.quarter







......HHH
.......H
@goatee.side







.....HH
......H
@goatee.front







.......HH
.......H
`)
