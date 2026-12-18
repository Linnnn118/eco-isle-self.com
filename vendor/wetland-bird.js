(() => {
  const T = THREE;
  const sphere = new T.SphereGeometry(1, 14, 10);
  const cone = new T.CylinderGeometry(.12, 1, 1, 8);
  // Low-poly feather cards. Contour/covert feathers use two-thirds fewer
  // triangles than the old 9x8 vane; flight feathers keep a smoother outline.
  function featherCard(widthSegments, heightSegments) {
    const card = new T.SphereGeometry(1, widthSegments, heightSegments);
    const vertices = card.attributes.position;
    for (let index = 0; index < vertices.count; index++) {
      const y = vertices.getY(index);
      vertices.setX(index, vertices.getX(index) * (.78 - .31 * y) + .11 * y * y);
      vertices.setZ(index, vertices.getZ(index) + .13 * y * y);
    }
    card.computeVertexNormals();
    return card;
  }
  const vane = featherCard(5, 4);
  const vaneHi = featherCard(7, 6);
  const wingShapes = new Set(['godwit', 'stint', 'dunlin', 'cuckoo', 'woodpecker', 'oriole', 'paradise',
    'shrike', 'magpie', 'tit', 'warbler', 'swallow', 'bulbul', 'myna', 'thrush']);
  const longBills = {godwit: .48, stint: .17, dunlin: .26, woodpecker: .24, oriole: .19, swallow: .11};
  const longTails = {paradise: .82, magpie: .64, cuckoo: .47, shrike: .34, woodpecker: .31, swallow: .43};
  const dark = new T.Color(0x20232b);
  const ivory = new T.Color(0xfff5df);
  const blush = new T.Color(0xe6a49a);
  const legDefault = new T.Color(0x625252);
  const billDefault = new T.Color(0x3d3837);
  const gold = new T.Color(0xbe853f);
  const crownRed = new T.Color(0xb84638);
  const russet = new T.Color(0xbd7547);
  const up = new T.Vector3(0, 1, 0);

  function joint(parent, name, x = 0, y = 0, z = 0) {
    const part = new T.Group();
    part.name = name;
    part.position.set(x, y, z);
    parent.add(part);
    return part;
  }

  // Merge the pieces attached to each pivot, keeping one material and one draw per pivot.
  function plumage(parent, material) {
    const positions = [], normals = [], colors = [], indices = [];
    const transform = new T.Object3D();
    const point = new T.Vector3(), normal = new T.Vector3(), basis = new T.Matrix3();
    const start = new T.Vector3(), end = new T.Vector3(), direction = new T.Vector3();
    const color = new T.Color();
    function append(geometry, tint, underside, variation) {
      transform.updateMatrix();
      basis.getNormalMatrix(transform.matrix);
      const {position, normal: sourceNormal} = geometry.attributes;
      const baseIndex = positions.length / 3;
      for (let index = 0; index < position.count; index++) {
        point.fromBufferAttribute(position, index).applyMatrix4(transform.matrix);
        normal.fromBufferAttribute(sourceNormal, index).applyNormalMatrix(basis);
        positions.push(point.x, point.y, point.z);
        normals.push(normal.x, normal.y, normal.z);
        const shade = 1 + .048 * Math.sin(point.x * 32 + point.z * 21) *
          Math.cos(point.y * 28 - point.z * 15);
        color.copy(tint);
        if (underside) color.lerp(underside, 1 - T.MathUtils.smoothstep(normal.y, -.67, .12));
        color.multiplyScalar(shade * variation);
        colors.push(color.r, color.g, color.b);
      }
      for (let index = 0; index < geometry.index.count; index++) indices.push(baseIndex + geometry.index.getX(index));
    }
    return {
      egg(x, y, z, sx, sy, sz, tint, underside = null, tilt = 0) {
        transform.position.set(x, y, z);
        transform.rotation.set(0, 0, tilt);
        transform.scale.set(sx, sy, sz);
        append(sphere, tint, underside, 1);
      },
      strip(a, b, width, depth, tint, geometry = vane, variation = 1) {
        start.fromArray(a);
        end.fromArray(b);
        direction.subVectors(end, start);
        transform.position.copy(start).lerp(end, .5);
        transform.scale.set(width, direction.length() * (geometry === cone ? 1 : .5), depth);
        transform.quaternion.setFromUnitVectors(up, direction.normalize());
        append(geometry, tint, null, variation);
      },
      finish() {
        const geometry = new T.BufferGeometry();
        geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
        geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
        geometry.setIndex(indices);
        const mesh = new T.Mesh(geometry, material);
        parent.add(mesh);
      }
    };
  }

  window.buildWetlandBird = (item, palette, material) => {
    const {shape, surface, id} = item;
    if (!wingShapes.has(shape)) return null;
    const number = Number(id.slice(3));
    const airborne = surface === 'air';
    const climbing = shape === 'woodpecker';
    const wader = ['godwit', 'stint', 'dunlin'].includes(shape);
    const bodyHeight = airborne ? .43 : climbing ? .49 : wader ? (shape === 'godwit' ? .64 : .42) : .30;
    const neckX = climbing ? -.02 : .175;
    const neckY = bodyHeight + .068;
    const headX = climbing ? -.075 : wader ? .12 : .125;
    const headY = climbing ? .29 : wader ? .24 : .157;
    const [back, belly, headColor, covert, billColor = billDefault] = palette.map(color =>
      color.clone().offsetHSL(0, .095, .032));
    if(number===11){
      back.set('#f1ba21');belly.set('#ffd63d');headColor.set('#ffcc28');
      covert.set('#34303a');billColor.set('#e48a59');
    }
    if(number===15){back.set(0x243440);covert.set(0x244e60);belly.set(0xf5f0df);headColor.set(0x1a222a)}
    if(number===20){back.set(0x788147);covert.set(0x586839);belly.set(0xeee8cc);headColor.set(0x36372f)}
    const body = new T.Group();
    body.name = 'Bird';
    const pivot = joint(body, 'Foot pivot');
    const torso = joint(pivot, 'Chest');
    const skin = plumage(torso, material);
    skin.egg(-.035, bodyHeight, 0, .327, .199, .18, back, belly, climbing ? 1.32 : .24);
    skin.egg(.125, bodyHeight -.013, 0, .183, .171, .154, belly, belly, .45);
    for (const side of [-1, 1]) {
      for (let index = 0; index < 13; index++) {
        const fraction = index / 12;
        const x = .16 - fraction * .31;
        const y = bodyHeight - .128 + .026 * Math.sin(fraction * Math.PI);
        const z = side * (.091 + .064 * Math.sin(fraction * Math.PI));
        const barring = number === 5 || number === 6 || number === 9 || number === 22 || number === 25;
        skin.strip([x + .043,y + .048,z], [x,y - .012,z + side * .004],
          .034, .012, barring && index % 2 === 0 ? covert : belly, vane, .91 + .03 * (index % 4));
      }
    }
    // Layered contour feathers: flanks, belly, breast, mantle, scapulars and
    // downy tufts. Closed low-poly vanes keep these affordable.
    const bodyRadius = u => Math.sqrt(Math.max(.04, 1 - u * u));
    const downColor = belly.clone().lerp(ivory, .34);
    for (const side of [-1, 1]) {
      for (let row = 0; row < 4; row++) {
        const theta = .42 + row * .30;
        for (let i = 0; i < 6; i++) {
          const u = .62 - i * .21, rad = bodyRadius(u);
          const x = -.035 + u * .315;
          const y = bodyHeight - .199 * rad * Math.cos(theta);
          const z = side * (.18 * rad * Math.sin(theta) + .008);
          const ny = -Math.cos(theta), nz = side * Math.sin(theta);
          skin.strip([x, y + ny * .004, z + nz * .004],
            [x - .062, y - .012 + ny * .014, z + .004 + nz * .012],
            .032, .010, row < 2 ? belly : covert, vane, .86 + .035 * ((i + row) % 4));
        }
      }
      for (let i = 0; i < 10; i++) {
        const u = -.34 + i * .075, rad = bodyRadius(u), theta = i % 2 ? .28 : .62;
        const x = -.035 + u * .30;
        const y = bodyHeight - .199 * rad * Math.cos(theta);
        const z = side * (.18 * rad * Math.sin(theta) + .012);
        skin.strip([x, y + .004, z], [x - .030, y - .012, z + side * .022],
          .018, .008, downColor, vane, .92 + .03 * (i % 3));
      }
      for (let row = 0; row < 3; row++) {
        const theta = .35 + row * .26;
        for (let i = 0; i < 5; i++) {
          const u = -.02 - i * .16, rad = bodyRadius(u);
          const x = -.035 + u * .315;
          const y = bodyHeight + .199 * rad * Math.cos(theta);
          const z = side * (.18 * rad * Math.sin(theta) + .006);
          skin.strip([x, y + .004, z], [x - .048, y - .012, z + side * .008],
            .036, .010, row === 2 ? covert : back, vane, .84 + .04 * (i % 4));
        }
      }
      for (let i = 0; i < 5; i++) {
        const x = .075 - i * .048;
        skin.strip([x, bodyHeight + .142 - i * .008, side * (.088 + i * .010)],
          [x - .125, bodyHeight + .070 - i * .011, side * (.145 + i * .006)],
          .040, .013, back, vane, .88 + .03 * (i % 3));
      }
      for (let i = 0; i < 4; i++) {
        const x = .155 - i * .055;
        skin.strip([x, bodyHeight + .055 - i * .040, side * .082],
          [x - .030, bodyHeight + .015 - i * .040, side * .104],
          .026, .009, belly, vane, .9 + .025 * (i % 3));
      }
    }
    for (let i = 0; i < 9; i++) {
      const x = .14 - i * .04, y = bodyHeight - .10 - (i % 3) * .014;
      skin.strip([x, y, 0], [x - .034, y - .014, .012 * Math.sin(i * 1.7)],
        .024, .008, downColor, vane, .9 + .03 * (i % 4));
    }
    skin.finish();

    const head = joint(torso, 'Neck and head', neckX, neckY);
    const face = plumage(head, material);
    face.strip([-.053,-.052,0], [headX,headY,0], wader ? .070 : .111,
      wader ? .072 : .105, belly);
    face.egg(headX, headY, 0, .146, .138, .132, headColor, number === 11 ? headColor : belly);
    const beakLength = longBills[shape] || .134;
    const facing = climbing ? -1 : 1;
    const beakX = headX + .105 * facing;
    const beakY = headY - .020;
    const beakTip = beakX + beakLength * facing;
    const beakSlope = shape === 'dunlin' ? -.045 : shape === 'godwit' ? .010 : -.012;
    face.strip([beakX,beakY + .004,0], [beakTip,beakY + beakSlope,0],
      wader ? .025 : .048, wader ? .019 : .045, billColor, cone);
    // Published beak tip (in head-local units) so world.js can attach stage
    // props such as a caught insect, berry, twig or mud pellet.
    head.userData.beakTip = new T.Vector3(beakTip + facing * .006, beakY + beakSlope, 0);
    head.userData.beakBase = new T.Vector3(beakX, beakY + .004, 0);
    if (shape === 'godwit') {
      face.strip([T.MathUtils.lerp(beakX, beakTip, .71),beakY + .003,0], [beakTip,beakY + beakSlope,0],
        .010, .009, dark, cone);
    }
    if (number === 10) face.egg(headX + .02, headY + .105, 0, .067, .039, .087, crownRed);
    const crest = shape === 'myna' || shape === 'paradise' || shape === 'bulbul';
    if (crest) {
      for (let index = 0; index < 7; index++) {
        const side = (index - 3) / 3;
        face.strip([headX + .018,headY + .078,side * .077],
          [headX - .099,headY + .162 - .039 * Math.abs(side),side * .051],
          .033, .014, headColor, vane, .85 + .035 * index);
      }
    }
    const eye = joint(head, 'Eyes and catchlights', headX, headY + .032);
    const eyes = plumage(eye, material);
    for (const side of [-1, 1]) {
      const z = side * .121;
      const eyeX = .054 * facing;
      const eyeY = headY + .032;
      if ([10, 16, 20, 25].includes(number)) {
        face.egg(headX - .035, headY - (number === 20 ? -.058 : .039), side * .109,
          .074, .038, .025, ivory, null, .10);
      }
      if (number === 11 || number === 13) {
        face.strip([headX - .122,eyeY - .01,z - side * .057],
          [headX + .107,eyeY + .01,z - side * .037], .045, .030, dark);
      }
      const eyeRing = number === 12 ? new T.Color(0x78abb9) : [6, 21, 23].includes(number) ? gold : headColor;
      face.egg(headX + eyeX, eyeY, z, .052, .052, .027, eyeRing);
      eyes.egg(eyeX, 0, z + side * .015, .041, .043, .018, dark);
      eyes.egg(eyeX + .011, .016, z + side * .029, .014, .015, .005, ivory);
      eyes.egg(eyeX - .011, -.011, z + side * .030, .006, .006, .004, ivory);
      face.egg(headX + .005, headY - .035, side * .119, .033, .019, .010, blush);
    }

    face.egg(beakX - facing*.004, beakY + .008, 0, wader?.020:.032, wader?.016:.026, wader?.017:.026,
      headColor, null, 1);
    for (const side of [-1,1]) face.egg(beakX + facing*.012, beakY + .010, side*.011,
      .006,.005,.004, dark);
    face.strip([headX + .045*facing, headY - .030, 0], [beakX - facing*.010, beakY - .030, 0],
      wader?.012:.018, .006, dark, cone, .9);
    // Culmen ridge and a fine gape line give the bill a readable profile.
    face.strip([beakX + facing*.030, beakY + .015, 0], [beakTip + facing*.004, beakY + beakSlope + .007, 0],
      wader?.011:.020, wader?.009:.016, billColor.clone().offsetHSL(0, -.03, .10), cone, 1.05);
    face.strip([headX + .043*facing, headY - .046, 0], [beakX + facing*.010, beakY - .016, 0],
      wader?.016:.028, .006, dark, cone, .84);
    // Nasal bristles over the nostrils.
    for (const side of [-1,1]) {
      face.strip([beakX - facing*.005, beakY + .020, side*.009],
        [beakX + facing*.035, beakY + .015, side*.018], .009, .005, headColor, vane, .8);
    }
    // Short nape feathers, brow, cheek contour, crown and throat hackles.
    for(const side of [-1,1]){
      if(number===20){
        for(let i=0;i<7;i++){
          const a=i*.2;
          face.strip([headX-.028-a*.06,headY+.119-a*.045,side*.079],
            [headX-.117-a*.04,headY+.118-a*.065,side*.084],.028,.014,ivory,vane,.94);
        }
        face.egg(headX-.052,headY-.021,side*.119,.046,.046,.013,ivory);
      }
      face.strip([headX+.031,headY+.081,side*.105],[headX+.10,headY+.062,side*.089],.016,.009,headColor,vane,1.14);
      // Crown feather rows, nape and cheek coverts.
      for (let i = 0; i < 5; i++) {
        face.strip([headX + .052 - i * .036, headY + .112 - i * .006, side * (.044 + i * .012)],
          [headX + .006 - i * .036, headY + .083 - i * .008, side * (.060 + i * .012)],
          .024, .009, headColor, vane, .86 + .035 * (i % 3));
      }
      for (let i = 0; i < 4; i++) {
        face.strip([headX - .052 - i * .030, headY + .060 - i * .032, side * .098],
          [headX - .112 - i * .026, headY + .018 - i * .028, side * .102],
          .022, .009, i < 2 ? headColor : back, vane, .84 + .04 * (i % 3));
      }
      // Throat hackles just below the bill.
      for (let i = 0; i < 3; i++) {
        face.strip([headX + .028, headY - .070 - i * .022, side * .038],
          [beakX - facing * .028, beakY - .058 - i * .024, side * .052],
          .018, .007, belly, vane, .86 + .03 * i);
      }
    }
    face.finish();
    eyes.finish();
    head.scale.setScalar(1.065);
    const jaw = joint(head, 'Lower bill', beakX, beakY);
    const lower = plumage(jaw, material);
    lower.strip([-.004 * facing,-.020,0], [beakLength * facing,beakSlope - .009,0],
      wader ? .013 : .023, wader ? .017 : .034, billColor, cone, .85);
    lower.finish();

    const trail = joint(torso, 'Tail', -.23, bodyHeight - .032);
    const rectrices = plumage(trail, material);
    const tailLength = longTails[shape] || .265;
    for (let index = -6; index <= 6; index++) {
      const fraction = Math.abs(index) / 6;
      const length = tailLength * (shape === 'swallow' ? .46 + fraction * .54 : 1 - fraction * .24);
      const drop = shape === 'paradise' ? -.40 : climbing ? -.34 : -.10;
      const end = [-length, drop * (1 - fraction * .32), index * (airborne ? .036 : .022)];
      const pigment = (number === 5 || number === 6 || number === 21) && index % 3 === 0 ? belly : covert;
      if(number===15||number===14){
        const sheen=new T.Color(number===15?(index%2?0x28585c:0x304861):0x789dba);
        rectrices.strip([-.065,.004,index*.014],[end[0],end[1]+.011,end[2]],.025,.009,sheen,vaneHi,1.07);
      }
      rectrices.strip([.04,.015,index * .013], end, .050 - fraction * .015, .018, pigment, vaneHi, 1 - fraction * .15);
      // A fine rachis runs down each of the longest tail feathers.
      if (fraction < .55) rectrices.strip([.02,.018,index * .013], [end[0]*.86,end[1]*.9+.008,end[2]*.86],
        .006, .006, pigment.clone().offsetHSL(0, 0, -.12), vane, 1.02);
    }
    // Greater, median and lesser upper tail coverts plus undertail coverts.
    for (let coverts = -3; coverts <= 3; coverts++) {
      rectrices.strip([-.01,.032,coverts*.016],[-.155,.048+Math.abs(coverts)*.008,coverts*.020],
        .050,.017,coverts%2?belly:covert,vane,.95);
      rectrices.strip([-.055,.010,coverts*.013],[-.205,.020+Math.abs(coverts)*.004,coverts*.017],
        .042,.014,coverts%2?covert:back,vane,.88);
      rectrices.strip([.005,-.020,coverts*.013],[-.150,-.040-Math.abs(coverts)*.004,coverts*.017],
        .038,.014,belly,vane,.90);
    }
    rectrices.egg(-.205,.012,0,.062,.032,.052,back,covert,.1);
    rectrices.finish();

    const wings = [], flightWings = [], legs = [];
    const legColor = wader ? dark : [21, 23].includes(number) ? billColor : legDefault;
    for (const side of [-1, 1]) {
      const shoulder = joint(torso, side < 0 ? 'Left shoulder' : 'Right shoulder', .025, bodyHeight + .047, side * .128);
      const upper = plumage(shoulder, material);
      if (airborne) {
        upper.strip([.006,.008,0], [-.058,.015,side * .45], .111, .149, back);
        for (let index = 0; index < 16; index++) {
          const span = .035 + index * .025;
          const x = -.08 - span * .21;
          upper.strip([x,.003,side * span], [x - .22 - .25 * span,-.031,side * (span + .06)],
            .055, .025, covert, vaneHi, .86 + .034 * (index % 5));
          if (index % 2 === 0) upper.strip([x + .092,.035,side * span], [x - .077,.046,side * (span + .029)],
            .042, .019, back, vane, .91 + .035 * (index % 4));
        }
        const elbow = joint(shoulder, 'Wing bend', -.065, .018, side * .395);
        const tips = plumage(elbow, material);
        tips.strip([.025,0,0], [-.192,-.017,side * .397], .077, .093, back);
        for (let index = 0; index < 14; index++) {
          const fraction = index / 13;
          const span = .03 + fraction * .33;
          const x = -.18 * fraction;
          tips.strip([x,.0,side * span], [x - .22 - .05 * fraction,-.031,side * (span + .11 + .045 * fraction)],
            .047 - fraction * .020, .017, covert, vaneHi, .87 + .04 * (index % 4));
          tips.strip([x + .034,.016,side * span], [x - .072,.022,side * (span + .07)],
            .033 - fraction * .015, .016, back, vane, .87 + .06 * (index % 4));
        }
        tips.finish();
        wings.push({side, shoulder, elbow});
      } else {
        upper.egg(-.092, -.030, side * .035, .205, .117, .063, back, covert, .18);
        upper.strip([-.004,-.006,side*.055],[-.268,-.056,side*.066],.066,.030,covert,vaneHi,.93);
        for (let prim = 0; prim < 7; prim++) {
          const f = prim / 6;
          upper.strip([-.108,-.018+f*.008,side*(.052+f*.014)],
            [-.286-.072*f,-.058-f*.024,side*(.082+f*.026)],
            .040-f*.006,.015,prim%2?covert:back,vaneHi,.90+f*.04);
          if (prim % 2 === 0) upper.strip([-.060,-.012+f*.006,side*(.055+f*.016)],
            [-.230-.060*f,-.048-f*.020,side*(.078+f*.026)],
            .028,.012,prim%3===0?back:covert,vane,.94+.03*(prim%3));
        }
        for (let row = 0; row < 5; row++) {
          const layer = row / 4;
          for (let index = 0; index < 9; index++) {
            const fraction = index / 8;
            const x = .037 - fraction * .24;
            const y = -.088 + layer * .145 - fraction * .061;
            const z = side * (.024 + .069 * Math.sin((fraction * .66 + .13) * Math.PI));
            const whitePatch = [10, 15, 21].includes(number) && row > 0 && index < 3;
            const pigment = whitePatch ? ivory : (row === 4 && number !== 14 ? back : covert);
            upper.strip([x,y,z], [x - .143 + layer * .034,y - .041,z - side * .015],
              row === 4 ? .026 : .031, row === 4 ? .013 : .017, pigment, vane, .86 + .04 * (index % 4));
          }
        }
        // Lesser coverts and alula at the front edge of the folded wing.
        for (let i = 0; i < 7; i++) {
          const f = i / 6;
          upper.strip([.012 - f * .085, .048 - f * .012, side * (.028 + .030 * Math.sin(f * Math.PI))],
            [.008 - f * .085, -.022 - f * .012, side * (.036 + .030 * Math.sin(f * Math.PI))],
            .022, .010, i % 2 ? covert : back, vane, .92 + .03 * (i % 3));
        }
        upper.strip([.030, .022, side * .060], [-.046, -.030, side * .074], .022, .010, covert, vane, 1.04);
        wings.push({side, shoulder});

        // Magpies and azure-winged magpies perch with folded wings, but need a
        // separate spread-wing rig for the trips between branches and ground.
        if (shape === 'magpie') {
          const flightShoulder = joint(torso, side < 0 ? 'Left flight wing' : 'Right flight wing',
            .025, bodyHeight + .047, side * .128);
          const flightUpper = plumage(flightShoulder, material);
          // Slim leading edge, gathered wing coverts, then a fan of long
          // primaries from the wrist. Keeping the flight feathers as separate
          // vanes makes the spread silhouette readable at game distance.
          flightUpper.strip([.024,.030,0], [-.052,.035,side * .38], .060,.042,back,vane,1.03);
          flightUpper.strip([.006,.040,0], [-.085,.046,side * .33], .034,.021,covert,vane,1.04);
          for (let i = 0; i < 9; i++) {
            const f = i / 8;
            const z0 = side * (.055 + f * .31);
            const x0 = -.012 - f * .015;
            const white = number === 15 && i >= 2 && i <= 5;
            flightUpper.strip([x0,.016,z0], [x0 - .19 - f * .055,.004,z0 + side * (.010 - f * .012)],
              .038 - f * .012, .014, white ? belly : i % 3 === 0 ? back : covert, vaneHi, 1.02 + .02 * (i % 3));
            flightUpper.strip([x0 + .034,.045,z0], [x0 - .095,.035,z0 + side * .018],
              .028 - f * .006, .012, i % 3 === 0 ? back : covert, vane, .97 + .025 * (i % 2));
          }
          for (let row = 0; row < 2; row++) for (let i = 0; i < 7; i++) {
            const f = i / 6, z0 = side * (.05 + f * .32), y0 = .063 + row * .020;
            flightUpper.strip([.020 - row * .012,y0,z0], [.020 - row * .012 - .105 - row * .035,y0 - .010,z0 + side * (.010 + f * .010)],
              .028 - row * .004, .012, row === 0 ? covert : i % 2 ? back : covert, vane, .94 + .018 * (i % 4));
          }
          if (number === 15) {
            // White scapular and wing-bar flash, the clearest field mark in flight.
            for (let i = 0; i < 5; i++) {
              const z0 = side * (.10 + i * .047);
              flightUpper.strip([.014,.060,z0], [-.158,.047,z0 + side * .016], .034,.014,belly,vane,1.08);
            }
          }
          flightUpper.finish();
          const flightElbow = joint(flightShoulder, 'Flight wing bend', -.055, .018, side * .38);
          const flightTips = plumage(flightElbow, material);
          for (let i = 0; i < 10; i++) {
            const f = i / 9;
            const z0 = side * (.012 + f * .024);
            const x0 = -.010 - f * .020;
            const endZ = side * (.105 + f * .30);
            const endX = x0 - (.19 + f * .075);
            const white = number === 15 ? i >= 4 && i <= 7 : number === 14 && i >= 7;
            flightTips.strip([x0,.004,z0], [endX,.001 + .005 * (i % 2),endZ],
              .035 - f * .012, .013, white ? belly : i % 3 === 0 ? back : covert, vaneHi, 1.02 + .025 * (i % 4));
            if (i % 2 === 0) flightTips.strip([x0 + .065,.024,z0 + side * .010],
              [endX + .115,.015,z0 + side * .040], .023,.011, covert, vane, .98);
          }
          for (let i = 0; i < 3; i++) {
            flightTips.strip([.020,.030,side * (.010 + i * .012)], [-.048 - i * .016,.022,side * (.030 + i * .042)],
              .026,.011, back, vane, 1.06);
          }
          flightTips.finish();
          flightShoulder.visible = false;
          flightWings.push({side, shoulder: flightShoulder, elbow: flightElbow});
        }
      }
      upper.finish();

      const leg = joint(pivot, side < 0 ? 'Left leg' : 'Right leg', .012, bodyHeight - .12, side * .096);
      const legsAndClaws = plumage(leg, material);
      const toeY = airborne ? -.07 : climbing ? -.153 : -leg.position.y + .02;
      const toeX = airborne ? -.23 : climbing ? -.205 : .090;
      const knee = airborne ? [-.105,-.095,0] : [-.033, toeY * .53, side * .009];
      const toe = [toeX, toeY, 0];
      legsAndClaws.strip([0,.012,0], knee, .043, .043, back);
      legsAndClaws.strip(knee, toe, wader ? .015 : .022, .019, legColor, cone);
      for (let finger = -1; finger <= 1; finger++) {
        const spread = finger * .031;
        const distal = [toeX + (climbing ? -.051 : .064), toeY, spread];
        const tip = [distal[0] + (climbing ? -.025 : .051), toeY - .023, spread * 1.55];
        legsAndClaws.strip(toe, distal, .012, .013, legColor, cone);
        legsAndClaws.strip(distal, tip, .009, .010, dark, cone);
      }
      if (!wader) legsAndClaws.strip(toe, [toeX - .059,toeY - .012,side * .028], .013, .010, legColor, cone);
      // Feathered tibial "trousers" and darker tarsal scute bands.
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26 + (side < 0 ? .3 : .9);
        legsAndClaws.strip([Math.cos(a) * .020, .030, Math.sin(a) * .020],
          [Math.cos(a) * .034, -.036, Math.sin(a) * .034], .020, .010,
          i % 2 ? belly : back, vane, .88 + .03 * (i % 3));
      }
      for (let band = 0; band < 3; band++) {
        const f = .30 + band * .20;
        const p = [knee[0] + (toe[0] - knee[0]) * f, knee[1] + (toe[1] - knee[1]) * f, knee[2] + (toe[2] - knee[2]) * f];
        const q = [knee[0] + (toe[0] - knee[0]) * (f + .09), knee[1] + (toe[1] - knee[1]) * (f + .09), knee[2] + (toe[2] - knee[2]) * (f + .09)];
        legsAndClaws.strip(p, q, wader ? .017 : .023, .021, legColor, cone, .72 + .05 * band);
      }
      legsAndClaws.finish();
      legs.push({side, leg});
    }

    const idleFlick=(t,id)=>Math.pow(Math.max(0,Math.cos(t*(1.31+id*.011))),16);
    const phase = Math.random() * 10;
    body.userData.discoveryHeight = neckY + headY + .21;
    body.userData.poseBird = ({time, moving, distance, action, attention, flying=false}) => {
      const t = time + phase;
      const interval = (t % 12.7) / 12.7;
      const localAction = action || (interval > .74 ? 'preen' : interval > .49 ? 'inspect' : interval > .36 ? 'call' : 'rest');
      const inspect = ['inspect','peck','hang','alert'].includes(localAction);
      const preen = localAction === 'preen';
      const call = localAction === 'call';
      const cold=localAction==='huddle',sleep=localAction==='roost';
      const tuck=cold||localAction==='tuck'||localAction==='roost'||localAction==='shelter';
      const bathe=localAction==='bathe';
      const hang=localAction==='hang';
      const nod = Math.max(0, Math.sin(t * (climbing||localAction==='peck' ? 17 : 7)+.48*Math.sin(t*2.7))) ** 3;
      const foragesLow = inspect && !moving && (wader || shape === 'thrush' || localAction==='peck');
      const feedingDepth = foragesLow ? nod * (wader ? .12 : .081) : 0;
      const happyBounce = !airborne && !tuck && !preen && (localAction === 'tilt' || localAction === 'inspect')
        ? .012 * Math.pow(Math.max(0, Math.sin(t * 2.25)), 6) : 0;
      torso.position.y = -feedingDepth + .007 * Math.sin(t * 3) + happyBounce;
      // Tits feed upside-down beneath a twig: rotate the torso around the feet.
      pivot.rotation.z=hang?Math.PI+.075*Math.sin(t*2):0;
      pivot.position.y=hang?2*(body.userData.footY||0)/body.scale.y-.012/body.scale.y:0;
      torso.rotation.z=tuck?-.10:bathe?.10*Math.sin(t*21):0;
      const fluffed = localAction === 'bask' || localAction === 'huddle' || localAction === 'roost';
      torso.scale.set(1 + (fluffed ? .045 : 0) + .006 * Math.sin(t * 2.3),
        1 + (fluffed ? .035 : 0) + .008 * Math.sin(t * 2.3), 1 + (fluffed ? .045 : 0));
      const balance=idleFlick(t,number);
      const yaw = Number.isFinite(attention) ? attention : Math.sin(t * 1.6) * (inspect ? .63 : .21);
      eye.scale.y = 1 - .94 * Math.max(0, Math.cos(t * 1.73)) ** 48;
      head.rotation.y = airborne ? .12 * Math.sin(t * 1.9) :
        T.MathUtils.clamp(yaw + (preen ? .75 : 0), -1.22, 1.22) * (foragesLow ? 1 - .73 * nod : 1);
      const dippingAngle = climbing ? .24 : foragesLow ? (shape === 'stint' ? -1.32 : -1.18) : -.43;
      head.rotation.z = airborne ? .075 * Math.sin(t * 2.2) : inspect ? dippingAngle * nod :
        preen ? -.27 - Math.sin(t * 8) * .14 : .091 * Math.sin(t * 2.75);
      head.position.set(neckX,neckY,0);
      if(tuck){
        head.rotation.y=sleep?2.76:cold?2.17:1.68;
        head.rotation.z=sleep?-.56:-.34;
        head.position.x-=sleep?.24:cold?.17:.09;
        head.position.y-=sleep?.13:cold?.11:.05;
        if(sleep)eye.scale.y=.075;
        if(cold)torso.position.y-=.12;
      }
      if(call)head.rotation.z+=.26*nod;
      if(hang)head.rotation.z=.30+.28*nod;
      head.rotation.x = localAction==='tilt'?.54*Math.sin(t*4.2):airborne ? 0 : Math.sin(t * 1.35) * (preen ? .72 : .11);
      if(!airborne&&!moving&&!tuck&&!preen){
        head.rotation.x+=balance*(number===20?.35:.16);
        head.rotation.y+=.16*Math.tanh(6*Math.sin(t*.83));
        torso.rotation.z+=.024*Math.sin(t*2.2);
      }
      jaw.rotation.z = call ? -facing * .27 * nod : 0;
      trail.rotation.z = Math.sin(t * (airborne ? 3.1 : 2.6)) * (airborne ? .15 : .09) + (preen ? -.16 : 0);
      trail.rotation.y = Math.sin(t * 2.2) * .12;
      if(!airborne&&!tuck){
        trail.rotation.z+=balance*(number===15?.31:.17);
        trail.scale.z=1+.16*balance+(flying?.22:0);
      }
      if (airborne) {
        const burst = .18 + .82 * T.MathUtils.smoothstep(Math.sin(t * 1.7), -.60, .31);
        const cycle = t * (number === 18 ? 31 : 27);
        const stroke = Math.sin(cycle) * burst;
        const bend = Math.sin(cycle - .82) * burst;
        for (const {side, shoulder, elbow} of wings) {
          shoulder.rotation.x = -side * (.09 + .94 * stroke);
          shoulder.rotation.y = side * (.04 + .21 * bend);
          elbow.rotation.x = -side * (.12 + .48 * bend);
          elbow.rotation.y = side * (.075 - .31 * stroke);
        }
      } else {
        const spreadFlight = flying && flightWings.length > 0;
        for (const {side, shoulder} of wings) {
          if (flightWings.length) shoulder.visible = !spreadFlight;
          if (spreadFlight) continue;
          shoulder.rotation.x = side * (flying||bathe ? .48+.76*Math.sin(t*(bathe?21:26)) : (preen ? -.36 : 0) + .038 * Math.sin(t * 3.3));
          shoulder.rotation.y = side * (flying ? -.55 : call ? -.20 * nod : 0);
        }
        if (flightWings.length) {
          const burst = .18 + .82 * T.MathUtils.smoothstep(Math.sin(t * 1.7), -.60, .31);
          const cycle = t * 26;
          const stroke = Math.sin(cycle) * burst;
          const bend = Math.sin(cycle - .82) * burst;
          for (const {side, shoulder, elbow} of flightWings) {
            shoulder.visible = spreadFlight;
            if (!spreadFlight) continue;
            shoulder.rotation.x = -side * (.09 + .94 * stroke);
            shoulder.rotation.y = side * (.04 + .21 * bend);
            elbow.rotation.x = -side * (.12 + .48 * bend);
            elbow.rotation.y = side * (.075 - .31 * stroke);
          }
        }
        const stride = Number.isFinite(distance) ? distance * (wader ? 25 : 37) : t * 8;
        for (const {side, leg} of legs) {
          if (spreadFlight) {
            leg.visible = true;
            leg.rotation.z = -1.9;
            leg.rotation.x = 0;
            leg.position.y = bodyHeight - .04;
            continue;
          }
          const step = Math.sin(stride + (side < 0 ? 0 : Math.PI));
          leg.visible=!((cold||localAction==='tuck')&&side>0);
          leg.rotation.x = 0;
          leg.rotation.z = moving ? .31 * step : 0;
          leg.position.y = bodyHeight - .12 + (moving ? Math.max(0, step) * .12 : localAction==='tuck'&&side>0?.14:0);
        }
      }
    };
    body.userData.poseBird({time: 0, moving: false});
    return body;
  };
})();
