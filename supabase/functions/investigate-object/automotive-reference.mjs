import {blockedIdentityReason,modelCodeOnLabel} from "./identity-label-evidence.mjs";
// Generated from docs/automotive-identification-reference.json; original generic evidence only.
export const AUTOMOTIVE_GROUPS = [
  {
    "group": "engine",
    "parts": [
      {
        "name": "spark plug",
        "evidence": [
          "thread",
          "ceramic insulator",
          "electrode",
          "stamped code"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "glow plug",
        "evidence": [
          "long heating tip",
          "terminal",
          "hex",
          "stamped code"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "ignition coil",
        "evidence": [
          "electrical connector",
          "plug boot",
          "mounting tabs"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "fuel injector",
        "evidence": [
          "nozzle",
          "connector",
          "fuel inlet",
          "etched number"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "high pressure fuel pump",
        "evidence": [
          "metal housing",
          "drive interface",
          "fuel ports",
          "stamped number"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "fuel rail",
        "evidence": [
          "injector seats",
          "pressure port",
          "mounting points"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "throttle body",
        "evidence": [
          "butterfly valve",
          "bore",
          "actuator connector"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "EGR valve",
        "evidence": [
          "exhaust passages",
          "actuator",
          "flange"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "turbocharger",
        "evidence": [
          "compressor and turbine housings",
          "identification plate"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "wastegate actuator",
        "evidence": [
          "actuator rod",
          "bracket",
          "pressure port"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "intercooler",
        "evidence": [
          "charge air connections",
          "core dimensions"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "intake manifold",
        "evidence": [
          "runner count",
          "flange pattern"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "exhaust manifold",
        "evidence": [
          "port count",
          "flange pattern"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "camshaft",
        "evidence": [
          "lobes",
          "journals",
          "overall length"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "crankshaft",
        "evidence": [
          "main and rod journals",
          "flange",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "piston",
        "evidence": [
          "crown shape",
          "ring grooves",
          "diameter"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "connecting rod",
        "evidence": [
          "big end",
          "small end",
          "centre distance"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "timing belt",
        "evidence": [
          "tooth profile",
          "width",
          "tooth count",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "timing chain",
        "evidence": [
          "link pitch",
          "link count",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "timing tensioner",
        "evidence": [
          "pulley or guide",
          "mounting interface"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "oil pump",
        "evidence": [
          "drive arrangement",
          "housing ports",
          "cast marks"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "engine mount",
        "evidence": [
          "rubber or hydraulic body",
          "bolt pattern"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "cylinder head",
        "evidence": [
          "valve layout",
          "casting code",
          "ports"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "head gasket",
        "evidence": [
          "bore count",
          "bore diameter",
          "hole pattern"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "valve cover",
        "evidence": [
          "bolt pattern",
          "breather",
          "oil cap location"
        ],
        "identificationLevel": "part_type_only"
      }
    ]
  },
  {
    "group": "electrical",
    "parts": [
      {
        "name": "alternator",
        "evidence": [
          "pulley",
          "electrical posts",
          "mounting ears",
          "label"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "starter motor",
        "evidence": [
          "solenoid",
          "pinion",
          "mounting flange",
          "label"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "ignition module",
        "evidence": [
          "connector",
          "mounting",
          "printed part number"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "engine control unit",
        "evidence": [
          "connector layout",
          "hardware and software identifiers"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "vehicle battery",
        "evidence": [
          "terminal layout",
          "case dimensions",
          "voltage and rated capacity"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "battery management sensor",
        "evidence": [
          "terminal clamp",
          "connector",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "automotive relay",
        "evidence": [
          "terminal diagram",
          "coil voltage",
          "current rating"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "automotive fuse",
        "evidence": [
          "body style",
          "current rating",
          "printed markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "fuse box",
        "evidence": [
          "fuse layout",
          "connector pattern",
          "housing label"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "wiring harness",
        "evidence": [
          "connector keying",
          "branch layout",
          "label"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "voltage regulator",
        "evidence": [
          "terminals",
          "housing",
          "printed identifier"
        ],
        "identificationLevel": "part_type_only"
      }
    ]
  },
  {
    "group": "sensors",
    "parts": [
      {
        "name": "ABS wheel speed sensor",
        "evidence": [
          "mounting",
          "cable length",
          "connector keying"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "crankshaft position sensor",
        "evidence": [
          "probe profile",
          "mounting",
          "connector"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "camshaft position sensor",
        "evidence": [
          "probe profile",
          "mounting",
          "connector"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "oxygen sensor",
        "evidence": [
          "thread",
          "probe",
          "wiring",
          "connector"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "mass air flow sensor",
        "evidence": [
          "air passage",
          "sensing element",
          "connector"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "manifold absolute pressure sensor",
        "evidence": [
          "pressure port",
          "connector",
          "mounting"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "coolant temperature sensor",
        "evidence": [
          "thread",
          "probe",
          "connector"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "oil pressure sensor",
        "evidence": [
          "thread",
          "pressure port",
          "connector"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "exhaust gas temperature sensor",
        "evidence": [
          "probe",
          "wire",
          "connector",
          "thread"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "knock sensor",
        "evidence": [
          "mounting hole",
          "connector",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "throttle position sensor",
        "evidence": [
          "shaft interface",
          "connector",
          "mounting"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "parking sensor",
        "evidence": [
          "face diameter",
          "keying",
          "connector"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "tyre pressure sensor",
        "evidence": [
          "valve interface",
          "housing",
          "label"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "fuel pressure sensor",
        "evidence": [
          "pressure fitting",
          "connector",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "boost pressure sensor",
        "evidence": [
          "pressure port",
          "mounting",
          "connector"
        ],
        "identificationLevel": "part_type_only"
      }
    ]
  },
  {
    "group": "brakes",
    "parts": [
      {
        "name": "brake disc",
        "evidence": [
          "diameter",
          "thickness",
          "hub height",
          "bolt pattern",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "brake pad",
        "evidence": [
          "backplate outline",
          "dimensions",
          "wear sensor",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "brake caliper",
        "evidence": [
          "piston count",
          "mount spacing",
          "hose connection",
          "casting"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "brake drum",
        "evidence": [
          "inside diameter",
          "depth",
          "mounting pattern"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "brake shoe",
        "evidence": [
          "arc radius",
          "width",
          "holes",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "brake master cylinder",
        "evidence": [
          "bore",
          "reservoir interface",
          "mounting",
          "outlets"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "ABS hydraulic module",
        "evidence": [
          "hydraulic ports",
          "connector",
          "exact label"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "brake hose",
        "evidence": [
          "end fittings",
          "length",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "brake servo",
        "evidence": [
          "shell diameter",
          "pushrod and mounting"
        ],
        "identificationLevel": "part_type_only"
      }
    ]
  },
  {
    "group": "steering and suspension",
    "parts": [
      {
        "name": "shock absorber",
        "evidence": [
          "mount types",
          "dimensions",
          "label"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "strut assembly",
        "evidence": [
          "spring seat",
          "mount",
          "bracket arrangement"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "coil spring",
        "evidence": [
          "wire diameter",
          "free length",
          "end shape",
          "paint markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "control arm",
        "evidence": [
          "bushing and joint locations",
          "casting number"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "ball joint",
        "evidence": [
          "stud taper",
          "mount pattern",
          "thread"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "tie rod end",
        "evidence": [
          "thread",
          "taper",
          "offset"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "anti roll bar link",
        "evidence": [
          "joint types",
          "centre distance"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "wheel hub bearing",
        "evidence": [
          "flange",
          "splines",
          "bolt pattern",
          "sensor interface"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "steering rack",
        "evidence": [
          "input shaft",
          "mounting",
          "ports or connector"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "power steering pump",
        "evidence": [
          "pulley",
          "mounting",
          "hydraulic ports"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "CV joint",
        "evidence": [
          "spline counts",
          "dimensions",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "driveshaft",
        "evidence": [
          "length",
          "spline counts",
          "joint types"
        ],
        "identificationLevel": "part_type_only"
      }
    ]
  },
  {
    "group": "transmission",
    "parts": [
      {
        "name": "clutch friction disc",
        "evidence": [
          "diameter",
          "spline count",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "clutch pressure plate",
        "evidence": [
          "diameter",
          "bolt pattern",
          "fingers"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "dual mass flywheel",
        "evidence": [
          "diameter",
          "ring gear",
          "bolt pattern"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "clutch release bearing",
        "evidence": [
          "bore",
          "contact face",
          "mounting"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "clutch slave cylinder",
        "evidence": [
          "mount",
          "fluid inlet",
          "pushrod"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "gearbox",
        "evidence": [
          "housing",
          "input and output interfaces",
          "transmission code"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "differential",
        "evidence": [
          "housing",
          "flanges",
          "label"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "universal joint",
        "evidence": [
          "cap diameter",
          "span",
          "retaining method"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "transmission filter",
        "evidence": [
          "housing outline",
          "inlet",
          "gasket pattern"
        ],
        "identificationLevel": "part_type_only"
      }
    ]
  },
  {
    "group": "cooling and filtration",
    "parts": [
      {
        "name": "radiator",
        "evidence": [
          "core dimensions",
          "hose positions",
          "mount arrangement"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "water pump",
        "evidence": [
          "impeller",
          "pulley or connector",
          "mounting face"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "thermostat",
        "evidence": [
          "housing",
          "flange",
          "temperature marking"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "cooling fan",
        "evidence": [
          "blade diameter",
          "motor connector",
          "shroud"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "expansion tank",
        "evidence": [
          "hose ports",
          "cap thread",
          "shape"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "heater matrix",
        "evidence": [
          "core dimensions",
          "tube arrangement"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "air conditioning compressor",
        "evidence": [
          "pulley or electrical connector",
          "port layout",
          "label"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "air conditioning condenser",
        "evidence": [
          "core dimensions",
          "fittings",
          "mounts"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "oil filter",
        "evidence": [
          "thread or cartridge dimensions",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "fuel filter",
        "evidence": [
          "connections",
          "housing",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "air filter",
        "evidence": [
          "element dimensions",
          "seal profile"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "cabin filter",
        "evidence": [
          "dimensions",
          "frame shape",
          "airflow marking"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "serpentine belt",
        "evidence": [
          "rib count",
          "length",
          "printed code"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "belt idler pulley",
        "evidence": [
          "diameter",
          "width",
          "bore",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      }
    ]
  },
  {
    "group": "motorcycle",
    "parts": [
      {
        "name": "motorcycle chain",
        "evidence": [
          "pitch",
          "roller width",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "motorcycle sprocket",
        "evidence": [
          "tooth count",
          "pitch",
          "spline or bolt pattern"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "motorcycle brake lever",
        "evidence": [
          "pivot geometry",
          "actuation interface",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "motorcycle clutch lever",
        "evidence": [
          "pivot and cable or hydraulic interface"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "motorcycle fork",
        "evidence": [
          "tube diameter",
          "axle and brake mounts"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "motorcycle rear shock",
        "evidence": [
          "mount types",
          "centre distance",
          "label"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "motorcycle regulator rectifier",
        "evidence": [
          "connector layout",
          "housing",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "motorcycle stator",
        "evidence": [
          "pole arrangement",
          "mounting",
          "wire connector"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "motorcycle ignition pickup",
        "evidence": [
          "mounting",
          "connector",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "motorcycle carburettor",
        "evidence": [
          "bore",
          "flange or spigot",
          "casting code"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "motorcycle fuel tap",
        "evidence": [
          "mounting",
          "outlets",
          "actuation"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "motorcycle wheel",
        "evidence": [
          "diameter",
          "width",
          "hub and axle interfaces"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "motorcycle exhaust silencer",
        "evidence": [
          "inlet",
          "mounting",
          "approval markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "motorcycle starter clutch",
        "evidence": [
          "gear teeth",
          "rollers",
          "mounting",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      }
    ]
  },
  {
    "group": "body and lighting",
    "parts": [
      {
        "name": "headlamp assembly",
        "evidence": [
          "lens outline",
          "mounting",
          "connector",
          "approval and part markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "rear lamp assembly",
        "evidence": [
          "lens outline",
          "connector",
          "mounting",
          "part markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "door mirror assembly",
        "evidence": [
          "base",
          "connector",
          "features",
          "side"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "window regulator",
        "evidence": [
          "rail layout",
          "cable or linkage",
          "mounting"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "door lock actuator",
        "evidence": [
          "latch geometry",
          "connector",
          "mounting"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "wiper motor",
        "evidence": [
          "output shaft",
          "connector",
          "mounting"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "wiper blade",
        "evidence": [
          "length",
          "attachment type",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "bonnet latch",
        "evidence": [
          "mounting",
          "release interface",
          "markings"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "bumper reinforcement",
        "evidence": [
          "profile",
          "mounting",
          "stamped number"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "wheel",
        "evidence": [
          "diameter",
          "width",
          "offset",
          "bolt pattern",
          "cast marks"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "tyre",
        "evidence": [
          "sidewall size",
          "load and speed ratings",
          "model markings"
        ],
        "identificationLevel": "part_type_only"
      }
    ]
  },
  {
    "group": "commercial and EV",
    "parts": [
      {
        "name": "air brake chamber",
        "evidence": [
          "housing",
          "port arrangement",
          "mounting and type label"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "air brake valve",
        "evidence": [
          "port identifiers",
          "mounting",
          "label"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "truck air dryer",
        "evidence": [
          "ports",
          "cartridge interface",
          "label"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "diesel particulate filter",
        "evidence": [
          "flanges",
          "sensor ports",
          "housing label"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "AdBlue dosing module",
        "evidence": [
          "fluid connections",
          "connector",
          "label"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "EV traction motor",
        "evidence": [
          "housing",
          "mount",
          "high voltage interface",
          "label"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "EV inverter",
        "evidence": [
          "connector and cooling layout",
          "label"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "onboard charger",
        "evidence": [
          "housing",
          "connectors",
          "label"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "EV DC DC converter",
        "evidence": [
          "housing",
          "connectors",
          "label"
        ],
        "identificationLevel": "part_type_only"
      },
      {
        "name": "EV charge inlet",
        "evidence": [
          "connector standard",
          "mounting",
          "label"
        ],
        "identificationLevel": "part_type_only"
      }
    ]
  }
];
function words(v){return String(v??"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();}

function escapeRegex(s){return s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");}

function known(v){return typeof v==="string"&&v.trim().length>0&&!/^(unknown|unconfirmed|not confirmed|not available|n\/a|none)(?:\s|$)/i.test(v.trim());}

function identifyPartType(object,groups){
 const t=words(object);
 if(!t||/\b(?:or|versus|vs|not|possibly|maybe|either|unknown|uncertain)\b/.test(t))return null;
 const matches=groups.flatMap(g=>g.parts.filter(p=>new RegExp("(?:^| )"+escapeRegex(words(p.name))+"(?:s|es)?(?:$| )").test(t)).map(p=>({...p,group:g.group})));
 const best=matches.filter(a=>!matches.some(b=>a!==b&&(" "+words(b.name)+" ").includes(" "+words(a.name)+" ")));
 return best.length===1?best[0]:null;
}

function printedCode(result,ocr){
 const code=known(result.part_number)?result.part_number.trim():known(result.model_number)?result.model_number.trim():"";
 const brand=known(result.manufacturer)?result.manufacturer:result.brand;
 if(!known(brand)||!code||code.length>80||!/[0-9]/.test(code)||words(code).replace(/ /g,"").length<4)return null;
 if(known(result.manufacturer)&&known(result.brand)&&words(result.manufacturer)!==words(result.brand))return null;
 if(/\b(?:mixed photos|different objects|conflicting|unreadable|unclear|not visible)\b/i.test([result.warning,result.exact_match_evidence].join(" ")))return null;
 const escaped=escapeRegex(code).replace(/\s+/g,"\\s+");
 const re=new RegExp("(?:^|[^A-Za-z0-9/_-])"+escaped+"(?:$|[^A-Za-z0-9/_-])","i");
 return (Array.isArray(ocr)?ocr:[]).some(p=>Number.isInteger(p?.photoIndex)&&p.photoIndex>=0&&p.photoIndex<15&&typeof p.text==="string"&&re.test(p.text.slice(0,5000))&&modelCodeOnLabel(p.text.slice(0,5000),code,result)&&(" "+words(p.text.slice(0,5000))+" ").includes(" "+words(brand)+" ")&&!/\b(?:compatible|replacement|replica|not|possibly|unreadable)\b/i.test(p.text))?code:null;
}

function applyAutomotiveReference(result,ocr,groups){
 if(!result||blockedIdentityReason(result)||result.is_vehicle_part!==true)return result;
 const part=identifyPartType(result.object,groups),code=printedCode(result,ocr);
 const safe="Vehicle fitment is unconfirmed. Verify the exact OEM/service part number against the manufacturer's vehicle-specific catalogue using the VIN or registration before ordering or fitting.";
 const safety="For safety-critical or high-voltage components, use a qualified technician. Do not dismantle, energise or depressurise a component for identification.";
 const hint=part?"If safe and accessible, photograph the identification label and mounting/connector details. Useful distinguishing features: "+part.evidence.join(", ")+".":"If safe and accessible, photograph the identification label, connector and mounting features.";
 return {...result,part_number:code??"Unknown",compatible_vehicles:"Not confirmed",compatibility:"Not confirmed",fitment_notes:safe+(code?" Printed marking is a candidate, not proof of OEM identity.":" No independently readable brand and number were matched on one photo."),vehicle_safety:safety,buyer_seller_check:safe,next_photo:!code?hint:result.next_photo,exact_match_status:!code&&result.exact_match_status==="exact"?"not_confirmed":result.exact_match_status,exact_match_confidence:!code&&result.exact_match_status==="exact"?0:result.exact_match_confidence,automotive_reference:part?{type:part.name,system:part.group,evidence:part.evidence,level:"part_type_only"}:null,automotive_revision:"2026-12-15.1"};
}
export function withAutomotiveReference(result,ocr){return applyAutomotiveReference(result,ocr,AUTOMOTIVE_GROUPS);}

