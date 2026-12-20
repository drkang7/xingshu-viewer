// Hand-registered cutout pieces in the pixel coordinates of the original paintings.
// The paths are clipping stencils only. No drawing is ever stretched to fit a pose.
// The extra paint along the joint is hidden behind the next overlapping layer.
const surfaces=new Map()
function surface(w,h){
  const n=document.createElement('canvas')
  n.width=w;n.height=h
  return n
}
class Stack{
  constructor(img){
    this.W=img.naturalWidth;this.H=img.naturalHeight;this.original=img
    const bitmap=surface(this.W,this.H)
    bitmap.getContext('2d',{willReadFrequently:true}).drawImage(img,0,0)
    this.by={base:{img:bitmap,x:0,y:0,key:'base'}}
    this.layers=[]
  }
  split(key,source,svg,seam=0,lock=null){
    const parent=this.by[source]
    const path=new Path2D(svg)
    const pts=svg.match(/-?\d+(?:\.\d+)?/g).map(Number)
    const xs=pts.filter((_,i)=>!(i%2)),ys=pts.filter((_,i)=>i%2)
    const pad=seam+2
    const x=Math.max(parent.x,Math.floor(Math.min(...xs)-pad)),y=Math.max(parent.y,Math.floor(Math.min(...ys)-pad))
    const w=Math.ceil(Math.min(parent.x+parent.img.width,Math.max(...xs)+pad)-x)
    const h=Math.ceil(Math.min(parent.y+parent.img.height,Math.max(...ys)+pad)-y)
    if(w<=0||h<=0)throw Error('empty layer '+key)
    const img=surface(w,h),c=img.getContext('2d',{willReadFrequently:true})
    c.translate(-x,-y)
    c.fill(path)
    if(seam>0){
      c.save()
      if(lock){c.beginPath();c.rect(...lock);c.clip()}
      c.lineJoin='round';c.lineWidth=seam*2;c.stroke(path)
      c.restore()
    }
    c.globalCompositeOperation='source-in'
    c.drawImage(parent.img,parent.x,parent.y)
    const b=parent.img.getContext('2d')
    b.save();b.resetTransform()
    b.translate(-parent.x,-parent.y)
    b.globalCompositeOperation='destination-out';b.fill(path)
    b.restore()
    this.by[key]={key,x,y,img}
  }
  // Restore only the strip that must stay with the supporting bone when locks
  // lift off a sleeve. The fringe is behind it, so the overlap is never doubled.
  support(key,svg,feather=12){
    const p=this.by[key],c=p.img.getContext('2d')
    const pts=svg.match(/-?\d+(?:\.\d+)?/g).map(Number)
    const xs=pts.filter((_,i)=>!(i%2)),ys=pts.filter((_,i)=>i%2)
    const x=Math.min(...xs)-2*feather,y=Math.min(...ys)-2*feather
    const matte=surface(Math.max(...xs)-x+2*feather,Math.max(...ys)-y+2*feather)
    const m=matte.getContext('2d')
    // Feather the stencil once. The painting itself stays sharp, even up close.
    m.translate(-x,-y)
    m.filter='blur('+feather+'px)';m.fill(new Path2D(svg))
    m.filter='none';m.globalCompositeOperation='source-in';m.drawImage(this.original,0,0)
    c.save();c.globalCompositeOperation='destination-over'
    c.drawImage(matte,x-p.x,y-p.y);c.restore()
    matte.width=matte.height=1
  }
  cel(key,rect,paint){
    const [x,y,w,h]=rect,img=surface(w,h),c=img.getContext('2d')
    c.translate(-x,-y);paint(c)
    return {key,img,x,y}
  }
  arrange(order){this.layers=order.split(' ').map(k=>this.by[k]).filter(Boolean)}
}

function cat(a,sit,silk){
  // Root -> middle -> tuft, tucked under the outer robe.
  if(sit){
    a.split('tail','base',silk?
      'M0 401 Q146 382 220 430 Q255 453 264 492 L284 544 L283 582 Q251 651 220 709 L210 762 L238 817 L256 845 L198 895 L0 894Z':
      'M0 402 Q179 374 238 437 Q275 477 281 531 L280 612 Q226 688 218 752 L243 816 L261 846 L264 875 L169 896 L0 898Z',14,[158,800,127,101])
    a.split('middle','tail','M-4 -4 L321 -4 L321 715 Q141 699 0 745Z',21,[34,675,197,89])
    a.split('tip','middle','M-4 -1 L310 -1 L321 569 L202 546 L136 525 L124 627 L-3 639Z',18,[137,490,150,101])
    a.split('hair','base',silk?
      'M-3 -3 L615 -3 L605 127 Q647 212 685 238 L664 356 L601 397 Q572 421 556 460 L541 490 L514 535 L487 551 L435 591 L421 615 Q322 652 366 721 L366 748 Q270 782 249 835 L-4 835Z':
      'M-3 -3 L615 -3 L605 127 Q647 212 685 238 L664 356 L601 397 Q576 421 556 476 L547 500 L499 515 L500 558 L514 584 Q472 562 445 567 L429 603 Q339 621 409 711 L399 756 Q271 783 253 834 L-4 835Z',13,[489,0,196,366])
    a.support('base','M567 361 L642 356 L627 526 L503 730 L386 811 L338 807 L312 780 L372 744 L363 690 L358 623 L399 579 L456 550 L509 479 L537 434Z')
    a.split('lace','hair',silk?
      'M4 239 L413 209 L519 252 Q551 270 631 167 L627 226 L532 363 L509 487 L425 419 L352 432 Q303 477 321 546 L284 548 L204 438 L2 403Z':
      'M2 211 L474 221 Q558 258 625 184 L620 236 Q580 324 468 370 L353 431 L325 512 L291 507 L236 425 L0 394Z',6,[443,140,192,236])
    a.support('hair','M561 157 L636 137 L653 230 L605 304 L525 368 L492 370 L529 323Z')
    a.split('upper','base','M-2 -2 L1260 -2 L1260 568 L950 602 L883 627 Q814 567 677 627 L579 591 L0 582Z',10,[381,548,703,114])
    a.split('head','upper','M453 -3 L900 -3 L924 365 L829 372 L796 337 L785 361 L765 372 L710 338 L665 373 L549 388Z',11,[585,302,297,91])
    a.split('leftEar','head','M592 -4 L660 -5 L702 76 L677 96 L642 98 L620 113 L595 77Z',7,[594,64,119,69])
    a.split('rightEar','head','M747 -3 L866 -2 L879 134 L838 125 Q810 102 750 101Z',8,[731,88,137,52])
    a.split('hands','base','M652 831 Q663 819 685 826 L704 847 L727 842 L802 847 L826 848 L873 845 Q896 802 917 829 L929 845 Q908 890 837 899 C755 910 698 903 645 851Z',7)
    a.split('cuff','base','M460 604 L631 657 Q684 773 682 826 L638 851 Q520 826 394 868 L324 901 L199 905 L300 760 L375 674Z',8)
    a.split('sleeve','base','M889 635 L935 594 L1115 565 L1249 711 L1252 919 L1195 870 Q1080 789 943 855 L920 822 Q897 808 870 842 L868 805Z',8)
    a.split('jewel','head','M707 257 L718 254 L731 277 L719 307 L715 336 L705 330 L702 297 L698 273Z',4)
  }else{
    a.split('tail','base',silk?
      'M-2 461 L160 472 L207 500 L233 530 Q263 568 262 632 L217 752 L224 818 L277 826 L328 815 L358 802 L348 834 Q293 863 248 913 L-2 928Z':
      'M-2 461 L160 472 L207 500 L232 530 Q263 568 264 633 L238 742 L243 799 L275 833 Q315 827 404 767 L403 782 Q317 834 265 901 L-2 929Z',10,[268,841,87,51])
    a.split('middle','tail','M-4 447 L282 447 L275 729 Q116 711 1 775Z',19,[42,686,157,95])
    a.split('tip','middle','M-2 448 L297 448 L302 610 L166 573 L84 642 L-3 653Z',16,[130,541,140,114])
    a.split('hair','base',silk?
      'M-1 -4 L573 -2 Q542 146 624 196 L595 273 L560 318 Q545 345 503 359 L483 403 L455 451 Q379 464 361 535 Q352 567 393 579 L349 606 L353 638 L352 669 L331 687 L296 703 L266 672 L228 530 L207 500 L162 462 L-2 453Z':
      'M-2 -4 L571 -2 Q538 110 623 196 L580 277 Q567 283 542 361 L498 375 L494 404 L460 406 Q465 431 434 448 L430 483 L455 513 Q373 545 363 663 L312 690 L269 692 L228 530 L207 500 L161 462 L-2 448Z',12,[461,1,176,302])
    a.support('base','M562 245 L620 244 L591 392 L520 476 L475 455 L435 457 L398 482 L382 477 L400 437 L433 396 L474 359 L527 329Z')
    a.split('lace','hair','M-5 100 L427 138 L479 173 Q526 193 579 132 L572 166 Q487 239 412 277 L319 301 L231 370 L178 408 L91 384 L-3 369Z',5,[451,112,135,120])
    a.support('hair','M489 135 L583 111 L568 187 L480 237 L451 220Z')
    a.split('upper','base','M-1 -4 L1025 -4 L1025 489 L816 451 L790 413 Q724 390 657 452 L636 458 Q569 420 470 411 L-2 426Z',10,[430,372,510,101])
    a.split('head','upper','M442 -2 L823 -3 L837 307 L754 291 L719 274 L693 258 L652 237 L623 264 L558 286 L518 342 L481 218Z',11,[553,216,271,81])
    a.split('leftEar','head','M552 -5 L612 -4 L638 67 L610 70 L585 79 L564 76Z',6,[558,48,86,64])
    a.split('rightEar','head','M664 76 L694 -3 L756 -1 L744 102 Q703 75 664 76Z',6,[668,56,84,58])
    a.split('hands','base','M714 570 L729 545 Q756 559 780 571 L800 534 Q827 535 825 562 L811 593 L779 624 L758 612 L744 590Z',5)
    a.split('cuff','base','M451 421 Q542 405 728 543 L710 580 Q685 642 642 698 L544 738 L388 883 L344 816 L436 646 L405 597Z',9)
    a.split('sleeve','base','M796 448 Q868 392 899 512 L988 665 L942 815 L835 688 L808 591 L824 541 L792 540Z',8)
    a.split('jewel','head','M637 190 L645 189 L657 206 L648 224 L647 244 L638 242 L634 223 L629 206Z',4)
    // The two loose ends are free to lift. The shoe, lining and hem remain pinned.
    a.split('cloth','base',silk?
      'M0 915 L215 915 L195 1017 L143 1053 L60 1172 L36 1208 L2 1209Z':
      'M-3 926 L239 921 L221 1015 L162 1026 L73 1114 L48 1217 L-4 1217Z',9,[142,940,119,81])
    a.split('ribbon','base',silk?
      'M-2 1429 L89 1332 L137 1303 L176 1306 L133 1337 L90 1436 L34 1462 L30 1497 L0 1508Z':
      'M0 1407 L33 1324 L108 1281 L194 1261 L157 1342 L136 1404 L70 1459 L41 1497 L-4 1513Z',10,[85,1261,113,80])
  }
  a.arrange('hair lace tail middle tip cloth ribbon base upper sleeve cuff hands head leftEar rightEar jewel')
}
function whale(a){
  // A continuous peduncle under the skirt, ending in a single rigid fluke.
  a.split('tail','base','M518 551 L565 569 L772 563 L1001 520 L1030 518 L1030 954 L737 919 L688 900 L668 887 Q649 869 645 853 Q652 822 605 790 Q558 759 549 723 Q535 671 518 551Z',13,[504,560,129,321])
  a.support('base','M477 502 L542 522 L531 563 L556 605 L507 679 L483 649Z',4)
  a.split('middle','tail','M754 940 L715 782 L695 746 L642 693 L638 559 L1036 523 L1034 962Z',19,[688,792,87,131])
  a.split('tip','middle','M630 517 L1032 506 L1032 765 L936 779 Q860 742 764 754 L634 784Z',12,[801,717,109,73])
  a.split('hair','base','M390 0 L1028 0 L1031 532 L900 558 L638 565 L616 546 L615 508 L584 478 L565 441 L553 423 L521 395 L501 351 Q490 307 461 298 L431 251 L417 199 L456 165 L423 99Z',13,[388,58,194,402])
  a.split('locks','hair','M504 368 Q618 365 689 285 L774 292 L964 320 L1026 346 L1030 603 L576 582Z',9,[491,248,269,160])
  a.support('base','M446 271 L490 302 L540 371 L577 431 L583 479 L482 445Z')
  a.split('upper','base','M-5 -1 L1032 -3 L1032 533 L559 518 L434 438 L401 448 Q346 410 285 439 L224 457 L-2 520Z',10,[180,387,402,148])
  a.split('head','upper','M196 -3 L552 -3 L542 292 L446 278 L418 260 L392 288 L363 276 L316 302 L249 346Z',11,[286,225,181,87])
  a.split('jewel','head','M416 207 L430 196 L444 216 L440 258 L427 265 L417 232Z',5)
  a.split('hands','base','M244 561 L263 540 L293 562 L334 540 Q350 532 358 565 L306 613 L295 625 L276 615 L259 592Z',6)
  a.split('cuff','base','M348 533 Q428 491 434 451 L554 449 L606 495 L607 550 L533 579 L510 604 L499 718 L451 747 L400 664 L357 566Z',8)
  a.split('sleeve','base','M199 488 L256 440 L273 494 L288 556 Q269 527 249 564 L228 664 L96 743 L29 721 L70 621Z',8)
  a.split('cloth','base','M708 1116 Q751 1118 778 1091 L931 1118 L1013 1330 L923 1314 L856 1248 L786 1210 L724 1156Z',12,[704,1092,94,63])
  a.split('pin','head','M527 118 L545 116 L548 198 L524 199 L521 183Z',2,[521,120,29,14])
  a.arrange('tail middle tip hair locks cloth base upper sleeve cuff hands head pin jewel')
}
function fox(a){
  a.split('tail','base','M776 333 L1073 93 L1540 0 L1540 1012 L988 885 L891 767 L861 731 L827 698 L807 654 L801 625 Q781 553 776 416Z',18,[752,389,94,232])
  a.split('middle','tail','M1047 934 Q1053 537 1118 372 L1111 43 L1542 -2 L1541 904Z',24,[1011,433,148,439])
  a.split('tip','middle','M1077 -1 L1541 0 L1542 451 Q1381 416 1071 427Z',21,[1080,367,444,149])
  a.split('head','base','M-5 -4 L543 -4 L467 382 Q382 314 279 397 L128 413 L-3 359Z',27,[102,273,406,181])
  a.split('leftEar','head','M120 -4 L182 -4 L238 127 L154 182Z',13,[120,118,111,90])
  a.split('rightEar','head','M221 152 L225 55 L264 -12 L331 114 L329 163 L290 184Z',14,[197,121,144,96])
  a.arrange('tail middle tip base head leftEar rightEar')
}
// Head, eyes and independent appendages in each field painting. Only anatomy
// protruding from the silhouette is articulated. Feet and ground contacts stay on the base.
const animals={
  beasts0:{eye:[246,95],head:[215,133,'M124 0 L333 0 L326 116 L286 115 L271 140 L248 158 L223 154 L192 142 L174 79Z']},
  beasts1:{eye:[70,166],head:[108,159,'M0 82 L106 78 L124 134 L144 163 L126 212 L66 232 L47 234 L2 211Z'],
    tail:[230,113,'M175 0 L334 0 L334 162 L272 152 L240 127 L222 95Z']},
  beasts2:{eye:[82,77],head:[92,113,'M0 0 L275 0 L250 105 L157 110 L122 102 L118 124 Q74 122 42 156 L0 115Z'],
    tail:[219,193,'M202 182 L244 133 L334 128 L334 300 L269 293 L242 223 L211 211Z']},
  beasts3:{eye:[264,177],head:[235,166,'M213 122 L273 125 L320 163 L301 221 L244 194 L208 182Z'],
    tail:[170,192,'M0 149 L114 182 L166 163 L190 201 L149 230 L159 243 L216 253 L257 301 L223 336 L0 335Z'],
    wing:[175,156,'M0 0 L178 0 L181 116 L195 145 L174 176 L0 168Z'],
    feather:[222,142,'M165 0 L335 0 L335 141 L279 160 L236 139 L220 119 L187 112Z']},
  beasts4:{eye:[112,82],head:[212,75,'M5 0 L202 0 L215 55 L203 96 L185 103 L154 100 L142 127 L17 146Z'],
    trinket:[229,181,'M215 180 L242 180 L244 230 L212 230Z']},
  beasts5:{eye:[155,195],head:[181,171,'M126 182 L162 145 L175 141 L217 168 L200 190 L155 210 L127 233 L115 209Z'],
    tail:[258,127,'M107 0 L333 0 L340 137 L285 143 L262 152 L239 122 L215 101 L169 112 L110 106Z'],
    claw:[79,171,'M0 143 L69 149 L101 183 L84 239 L97 297 L61 321 L0 305Z']},
  beasts6:{eye:[279,148],head:[230,159,'M196 72 L268 90 L310 88 L328 122 L328 217 L269 221 L229 200 L197 176Z'],
    tail:[63,103,'M0 0 L163 0 L146 48 L119 78 L70 104 L47 132 L0 113Z']},
  beasts7:{eye:[152,68],head:[100,93,'M1 0 L174 0 L206 77 L194 121 L128 125 L90 116 L30 92 L0 95Z'],
    tail:[286,126,'M175 0 L332 0 L328 137 L292 146 L274 117 L226 100Z']},
  beasts8:{eye:[244,142],head:[218,152,'M169 38 L283 24 L333 54 L332 232 L269 240 L204 215 L168 173Z']}
}
function animal(a,art){
  const stats=a.animal=animals[art]
  for(const key of ['head','tail','wing','feather','claw','trinket']){
    if(stats[key])a.split(key,'base',stats[key][2],key==='trinket'?2:7)
  }
  a.arrange('tail wing feather base claw head trinket')
}
function beastPose(a,p,d){
  const {head,tail,wing,feather,claw,trinket}=a.animal
  d.head=joint(unit,head[0],head[1],p.neck*.88,0,-p.rise*.34)
  if(tail)d.tail=joint(unit,tail[0],tail[1],p.tail*(wing?.49:.89)+p.tip*.13)
  if(wing)d.wing=joint(unit,wing[0],wing[1],p.cloth*1.4+p.tail*.21-p.lean,-.15*p.drift,p.rise*.26)
  if(feather)d.feather=joint(unit,feather[0],feather[1],-.44*p.lace-.17*p.tail,.24*p.drift,-p.rise*.26)
  if(claw)d.claw=joint(unit,claw[0],claw[1],p.tail*.61-p.paws)
  if(trinket)d.trinket=joint(unit,trinket[0],trinket[1],p.jewel)
  return d
}
function palm(a,blade){
  if(blade){
    a.split('grip','base','M0 0 L921 0 L1002 327 L994 436 Q915 414 910 558 L870 681 L852 753 L771 841 L-2 841Z',11,[877,423,134,121])
    a.split('knot','grip','M816 522 L879 530 L863 606 L819 759 L788 842 L588 842 L631 640Z',4,[835,505,26,40])
    a.split('fringe','knot','M732 636 L854 648 L833 802 L791 847 L587 847 L628 674Z',5,[792,625,41,33])
    a.arrange('knot fringe grip base')
  }else{
    a.split('grip','base','M0 0 L906 0 L855 428 Q782 451 756 531 L460 556 L-6 507Z',9,[721,406,168,162])
    a.split('thumb','grip','M570 126 L664 117 L747 283 Q676 288 657 334 L600 268Z',6,[621,268,103,74])
    a.split('ring','grip','M376 182 L389 154 L449 179 L443 241 L421 267 L430 339 L391 346 L385 271 L403 230Z',5,[390,271,45,82])
    a.split('little','grip','M453 202 L498 224 L479 299 L486 352 L446 365 L442 315Z',6,[440,271,49,102])
    a.arrange('grip thumb ring little base')
  }
}
function handPose(a,p,d){
  const blade=a.kind==='blade'
  const swing=p.lean+p.neck*.27+p.paws*.73+.00316*p.reach
  d.grip=joint(unit,blade?953:806,blade?476:483,swing,0,-.2*p.rise)
  if(blade){
    d.knot=joint(d.grip,851,530,-swing+.96*p.jewel-.47*p.lace)
    d.fringe=joint(d.knot,811,641,p.lace+1.62*p.cloth-.39*p.jewel)
  }else{
    const bend=.0031*p.reach-.22*p.neck+.75*p.paws+.0019*p.rise
    d.thumb=joint(d.grip,688,293,-.53*bend)
    d.ring=joint(d.grip,409,298,.82*bend+.32*p.cloth)
    d.little=joint(d.grip,465,321,bend+.22*p.locks)
  }
  return d
}
const humanJoints={
  veil:[.565,.153,.426],
  people0:[.61,.14,.313],people1:[.60,.141,.321],people2:[.554,.14,.316],people3:[.573,.146,.33],
  visitors0:[.57,.133,.312],visitors1:[.56,.168,.33],visitors2:[.48,.15,.308],visitors3:[.57,.163,.32],
  guests0:[.54,.149,.313],guests1:[.50,.132,.325],guests2:[.454,.143,.319],guests3:[.672,.205,.371],
  adepts0:[.477,.133,.303],adepts1:[.590,.146,.306],adepts2:[.476,.143,.327],adepts3:[.57,.161,.318],
  crowd0:[.55,.149,.321],crowd1:[.568,.16,.318],crowd2:[.628,.17,.334],crowd3:[.611,.158,.312],
  npc0:[.55,.168,.361],npc1:[.402,.147,.32],npc2:[.544,.196,.373],npc3:[.494,.148,.344]}
export function anatomy(art){
  if(art==='palm')return 'hand'
  if(art==='handblade')return 'blade'
  if(art.startsWith('hero'))return 'cat'
  if(art.startsWith('meditate'))return 'sit'
  if(art==='whale'||art==='fox')return art
  if(Object.hasOwn(animals,art))return 'beast'
  if(Object.hasOwn(humanJoints,art))return 'human'
  return ''
}
function passer(a,art){
  if(art==='veil'){
    // Hood turns from the clasp. The two silk pendants move on separate pivots.
    a.split('upper','base','M0 0 L756 0 L756 974 Q430 877 0 975 Z',14)
    a.split('head','upper','M165 0 L610 0 L610 317 Q515 277 443 329 Q337 345 164 290Z',10)
    a.split('leftCord','upper','M424 388 L449 389 L463 860 L415 860Z',4)
    a.split('rightCord','upper','M493 382 L516 386 L537 863 L485 861Z',4)
    a.human=[430,317,885]
    a.arrange('base upper leftCord rightCord head')
    return
  }
  const [cx,ny,waist]=humanJoints[art],x=Math.round(cx*a.W),y=Math.round(ny*a.H),v=Math.round(waist*a.H)
  const L=a.W
  a.split('upper','base',`M0 0 L${L} 0 L${L} ${v} L0 ${v}Z`,6)
  // Umbrellas, spears and fans must not jump along with a hat.
  const half=Math.round(a.H*.083)
  const noHead=['guests3','adepts0','npc0'].includes(art)
  if(!noHead)a.split('head','upper',`M${x-half} 0 L${x+half} 0 L${x+half} ${y+2} Q${x} ${y-10} ${x-half} ${y+4}Z`,6)
  a.human=[x,y,v]
  a.arrange('base upper head')
}

// Eyelids are discrete painted cels over the undistorted eye. During an open gaze
// only the iris is translated behind its original corneal aperture and lash line.
const eyes={
  cat:[
    {box:[669,145,43,20],outer:[674,152.5],inner:[706,159.7],iris:[694.1,154.6,6.65],tone:['#e6a654','#7a3313'],lid:['#ba7351','#efbd99','#f1c8b2']},
    {box:[721,154,17,18],outer:[735,158.8],inner:[723,162.5],iris:[729.8,163.5,4.7],tone:['#e1a857','#612910'],lid:['#9a5631','#e5ac7f','#e7b593']}
  ],
  whale:[
    {box:[359,158,31,19],outer:[386,167.6],inner:[363,173.3],iris:[372.3,168.9,5.3],tone:['#8eacc4','#302839'],lid:['#a16b57','#e3b198','#edc5b3']},
    {box:[331,170,19,16],outer:[334.9,176.7],inner:[347.3,177.9],iris:[340.8,178.1,4.22],tone:['#8aa6b9','#222133'],lid:['#ab745e','#daac99','#f0cfbd']}
  ]
}
function eye(c,e,close,gx,gy,source){
  const [X,Y]=e.outer,[xi,yi]=e.inner,[cx,cy,r]=e.iris
  const d=Math.sign(xi-X),span=Math.abs(X-xi), small=span<16
  const w=small?.94:1
  const lidY=small?-3.2:-3.86,baseY=small?4.8:6.95
  const x1=X+d*span*.34,x2=X+d*span*.83
  const line=(a,b,offset)=>{c.beginPath();c.moveTo(X,Y+offset);c.bezierCurveTo(x1,a,x2,b,xi,yi+offset*.14)}
  const upper1=Y+lidY,upper2=Y+lidY-.1
  const bottom1=Y+baseY,bottom2=yi+1.55
  const eyePath=()=>{
    line(upper1,upper2,0)
    c.bezierCurveTo(x2,bottom2,x1,bottom1,X,Y)
    c.closePath()
  }
  c.save()
  c.lineCap='round'
  if(!close){
    // Use the actual painted iris, including its pigment and catchlights. The surrounding
    // aperture never follows it, so there is no colour change on leaving a neutral gaze.
    eyePath();c.clip()
    const dx=gx*(small?1.02:2.76),dy=gy*(small?.52:.88)
    c.fillStyle='#f9deca';c.fill()
    c.drawImage(source,e.box[0],e.box[1],e.box[2],e.box[3],e.box[0]+dx,e.box[1]+dy,e.box[2],e.box[3])
    c.restore();return
  }
  const k=close/6,y0=Y+k*(small?1.65:1.86),y1=upper1+k*(bottom1-upper1+.39),y2=upper2+k*(bottom2-upper2+.61)
  const skin=c.createLinearGradient(cx,Y-6,cx,yi+1.3)
  skin.addColorStop(0,e.lid[0]);skin.addColorStop(.49,e.lid[1]);skin.addColorStop(1,e.lid[2])
  c.beginPath()
  c.moveTo(X-2.1*d,Y-1.72)
  c.bezierCurveTo(x1,upper1-2,x2,upper2-2,xi+d,yi-.72)
  c.lineTo(xi+d,yi+1.1)
  c.bezierCurveTo(x2,y2+.64,x1,y1+.94,X-1.9*d,y0+.5)
  c.closePath();c.fillStyle=skin;c.fill()
  c.shadowColor='#a75736aa';c.shadowBlur=.95
  c.beginPath();c.moveTo(X-d*2.14,y0-.87);c.bezierCurveTo(x1,y1,x2,y2,xi,yi+.61*k)
  c.lineWidth=small?1.14:1.48*w;c.strokeStyle='#311817';c.stroke()
  if(!small){
    c.beginPath();c.moveTo(X+d*6,y0+.34);c.lineTo(X-d*2,y0-2.2);c.lineTo(X+d*1.88,y0+.69)
    c.fillStyle='#2b1916';c.fill()
    c.shadowBlur=0
    line(upper1-.45,upper2-.78,-1.54)
    c.lineWidth=.74;c.strokeStyle='#87483587';c.stroke()
    c.strokeStyle='#fee6b553';c.beginPath();c.moveTo(x1,Y-.12);c.lineTo(x2,Y-.52);c.stroke()
  }
  c.restore()
}
function face(a,kind){
  const cat=kind==='cat',region=cat?[667,142,73,34]:[329,156,63,33]
  a.face=new Map()
  for(let v=1;v<=6;v++)a.face.set('blink'+v,a.cel('head',region,c=>eyes[kind].forEach(e=>eye(c,e,v,0,0))))
  for(let x=-3;x<=3;x++)for(let y=-2;y<=2;y++){
    if(!x&&!y)continue
    a.face.set(x+','+y,a.cel('head',region,c=>eyes[kind].forEach(e=>eye(c,e,0,x/3,y/2,a.original))))
  }
  const cheek=cat?[672,173]:[380,185]
  a.cheek=[1,2,3].map(i=>a.cel('head',[cheek[0]-22,cheek[1]-13,44,26],c=>{
    c.translate(...cheek);c.scale(1,.58)
    const hue=c.createRadialGradient(0,0,1,0,0,21)
    hue.addColorStop(0,'rgba(248,88,72,'+(.052*i)+')');hue.addColorStop(1,'rgba(248,80,78,0)')
    c.fillStyle=hue;c.fillRect(-22,-22,44,44)
  }))
  const mouth=cat?[702,191,25,13]:[346,204,28,15]
  a.voice=[1,2,3].map(i=>a.cel('head',mouth,c=>{
    const x=cat?717:357,y=cat?196.5:211.2
    c.translate(x,y);c.rotate(cat?.046:-.19)
    c.fillStyle='#69272a';c.beginPath()
    c.moveTo(-7,-.63);c.quadraticCurveTo(.3,-i*.82-1.1,6,-.44)
    c.quadraticCurveTo(-.5,i*1.94+1.8,-7,-.63);c.fill()
    c.beginPath();c.ellipse(0,1.4,3.74,.54*i,0,0,6.29);c.fillStyle='#db807a';c.fill()
    c.beginPath();c.ellipse(-.9,-.73,3.86,.78,0,0,6.29);c.fillStyle='#fff3dfcf';c.fill()
  }))
}
export function getLayers(art,img){
  if(surfaces.has(art))return surfaces.get(art)
  const a=new Stack(img),kind=anatomy(art)
  if(kind==='beast')animal(a,art)
  if(kind==='hand'||kind==='blade')palm(a,kind==='blade')
  if(kind==='human')passer(a,art)
  if(kind==='cat'||kind==='sit')cat(a,kind==='sit',art.endsWith('silk'))
  if(kind==='whale')whale(a)
  if(kind==='fox')fox(a)
  if(kind==='cat'||kind==='whale')face(a,kind)
  a.kind=kind
  surfaces.set(art,a)
  return a
}
// Rotation and translation only. A matrix here always has a unit determinant.
const unit={x:0,y:0,c:1,s:0,r:0}
function joint(parent,x,y,angle=0,dx=0,dy=0){
  const r=parent.r+angle,s=Math.sin(r),c=Math.cos(r)
  return {c,s,r,
    x:parent.x+parent.c*(x+dx)-parent.s*(y+dy)-c*x+s*y,
    y:parent.y+parent.s*(x+dx)+parent.c*(y+dy)-s*x-c*y}
}
export function solve(a,p){
  const d={base:unit},k=a.kind,whale=k==='whale',sit=k==='sit'
  if(k==='beast')return beastPose(a,p,d)
  if(k==='hand'||k==='blade')return handPose(a,p,d)
  if(k==='human'){
    const [x,y,v]=a.human
    d.upper=joint(unit,a.W*.5,v,p.lean*.94,p.drift*.41,-p.rise*.46)
    if(a.by?.leftCord){
      d.upper=joint(unit,x,v,p.lean*.45,p.drift*.3,-p.rise*.4)
      d.leftCord=joint(d.upper,436,390,p.jewel*.16)
      d.rightCord=joint(d.upper,502,390,p.jewel*.12)
    }
    d.head=joint(d.upper,x,y,p.neck*(a.by?.leftCord ? .60 : .97))
    return d
  }
  if(k==='fox'){
    d.tail=joint(unit,793,544,p.tail)
    d.middle=joint(d.tail,1082,695,p.middle)
    d.tip=joint(d.middle,1325,434,p.tip)
    d.head=joint(unit,282,355,p.neck,0,-p.rise*.61)
    d.leftEar=joint(d.head,193,145,p.listenL)
    d.rightEar=joint(d.head,276,156,p.listenR)
    return d
  }
  if(whale){
    d.upper=joint(unit,333,438,p.lean,p.drift,-p.rise)
    d.head=joint(d.upper,402,249,p.neck)
    d.hair=joint(d.head,465,188,p.hair-.61*p.neck)
    d.locks=joint(d.hair,568,346,p.locks)
    d.jewel=joint(d.head,428,210,p.jewel)
    d.pin=joint(d.head,534,126,p.jewel*1.44-p.locks*.4)
    d.cloth=joint(unit,753,1126,p.cloth*2.1-p.tail*.089)
    d.tail=joint(unit,563,706,p.tail*.8)
    d.middle=joint(d.tail,700,845,p.middle*.69)
    d.tip=joint(d.middle,857,755,p.tip*.9)
    d.cuff=joint(unit,480,474,-p.paws,p.drift*.36,-p.rise*.53)
    d.sleeve=joint(unit,224,477,p.paws,p.drift*.4,-p.rise*.53)
    d.hands=joint(unit,295,583,p.lean*.46,p.drift*.43,-p.rise*.4-p.reach*.36)
  }else if(sit){
    d.upper=joint(unit,798,606,p.lean*.8,p.drift,-p.rise)
    d.head=joint(d.upper,749,313,p.neck*.71)
    d.hair=joint(d.head,600,132,p.hair*.69-p.neck*.61)
    d.lace=joint(d.hair,540,259,p.lace*.72)
    d.leftEar=joint(d.head,650,89,p.listenL*.92)
    d.rightEar=joint(d.head,806,105,p.listenR*.86)
    d.jewel=joint(d.head,712,266,p.jewel)
    d.tail=joint(unit,236,856,p.tail*.94)
    d.middle=joint(d.tail,122,720,p.middle*.83)
    d.tip=joint(d.middle,218,561,p.tip*.94)
    d.cuff=joint(unit,487,729,p.paws*.72,p.drift*.29,-p.rise*.41)
    d.sleeve=joint(unit,996,746,-p.paws*.65,p.drift*.29,-p.rise*.45)
    d.hands=joint(unit,803,848,p.lean*.37,0,-p.rise*.52-p.reach*.25)
  }else{
    d.upper=joint(unit,726,425,p.lean,p.drift,-p.rise)
    d.head=joint(d.upper,664,232,p.neck)
    d.hair=joint(d.head,556,144,p.hair*.89-.79*p.neck)
    d.lace=joint(d.hair,498,194,p.lace)
    d.leftEar=joint(d.head,595,76,p.listenL)
    d.rightEar=joint(d.head,710,83,p.listenR)
    d.jewel=joint(d.head,643,195,p.jewel)
    d.cloth=joint(unit,210,975,p.cloth*2.32-.12*p.tail)
    d.ribbon=joint(unit,127,1301,p.cloth*1.05+.28*p.lace)
    d.tail=joint(unit,311,856,p.tail)
    d.middle=joint(d.tail,139,748,p.middle*.78)
    d.tip=joint(d.middle,198,593,p.tip)
    d.cuff=joint(unit,529,475,-p.paws*.66,p.drift*.34,-p.rise*.53)
    d.sleeve=joint(unit,858,488,p.paws*.72,p.drift*.33,-p.rise*.5)
    d.hands=joint(unit,777,580,p.lean*.57,p.drift*.44,-p.rise*.45-p.reach*.31)
  }
  return d
}
export function paintLayers(a,p,draw,bones=solve(a,p)){
  const submit=part=>{
    const {x,y,s,c,r}=bones[part.key]
    const midX=part.x+part.img.width/2,midY=part.y+part.img.height/2
    draw(part.img,x+c*midX-s*midY-a.W/2,y+s*midX+c*midY-a.H/2,r)
  }
  for(const part of a.layers)submit(part)
  if(!a.face)return
  const eyeKey=p.lids>=1/12?'blink'+Math.round(p.lids*6):Math.round(3*p.gazeX)+','+Math.round(2*p.gazeY)
  if(p.warm>.19)submit(a.cheek[Math.min(2,Math.floor(p.warm*3))])
  if(a.face.has(eyeKey))submit(a.face.get(eyeKey))
  if(p.voice>.22)submit(a.voice[Math.min(2,Math.floor(p.voice*3))])
}

// A small per-piece alpha map is built lazily, never from the whole viewport.
// Transform the contact point back through the live joint, so the empty crescent
// inside a moving tail and transparent space above the head remain empty.
function covered(part,x,y){
  const {width:w,height:h}=part.img
  if(x<0||y<0||x>=w||y>=h)return false
  if(!part.mask){
    const m=surface(Math.max(1,Math.ceil(w/5)),Math.max(1,Math.ceil(h/5)))
    const c=m.getContext('2d',{willReadFrequently:true})
    c.drawImage(part.img,0,0,m.width,m.height)
    const rgba=c.getImageData(0,0,m.width,m.height).data
    const bits=new Uint8Array(m.width*m.height)
    for(let i=0;i<bits.length;i++)bits[i]=rgba[4*i+3]
    part.mask={bits,w:m.width,h:m.height}
  }
  const mask=part.mask
  return mask.bits[Math.floor(y*mask.h/h)*mask.w+Math.floor(x*mask.w/w)]>41
}
export function partAt(sheet,bones,x,y){
  for(let i=sheet.layers.length-1;i>=0;i--){
    const l=sheet.layers[i],m=bones[l.key]
    const dx=x-m.x,dy=y-m.y
    if(covered(l,m.c*dx+m.s*dy-l.x,m.c*dy-m.s*dx-l.y))return l.key
  }
  return ''
}
