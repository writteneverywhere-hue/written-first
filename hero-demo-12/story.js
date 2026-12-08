/* =========================================================
   Section 2: inside the sock, one scroll at a time.
   Scroll 1  Softness   the heel under a magnifier: terry loops stand up, a heel lands on them, they spring back
   Scroll 2  Weaving    the leg under the magnifier: the rib knits itself row by row, stretches open, snaps back
   The page snaps from one to the next; each plays once when it arrives (it is not tied to the scroll position).
   ========================================================= */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ribPatch, terryPatch } from './yarn.js';

const root = document.getElementById('story'), stage = document.getElementById('storyStage');
const lens = document.getElementById('lens'), cv = document.getElementById('lensGL');
const loupe = document.getElementById('loupe'), loupeHi = document.getElementById('loupeHi');   // the round magnifier the rib step is shown in
const photo = document.getElementById('storySock'), svg = document.getElementById('storyLink');
const ring = svg.querySelector('circle'), link = svg.querySelector('path'), mini = document.getElementById('miniGlass');
const chaps = [...root.querySelectorAll('.chap')], dots = [...root.querySelectorAll('.story__rail i')];
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = window.matchMedia('(pointer: coarse)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const back = x => { x = clamp(x); const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const spring = x => { x = clamp(x); return x === 0 ? 0 : x === 1 ? 1 : Math.pow(2, -9 * x) * Math.sin((x * 10 - 0.75) * (2 * Math.PI) / 3) + 1; };

// where on the sock photo each chapter looks (fractions of the image)
const SPOT = [[0.70, 0.672], [0.515, 0.43]], LOGO = [0.487, 0.23];   // heel, leg, and the Written logo on the photo
const T_MOVE = 3.9;                                    // step 2: after the stretch, the magnifier travels to the logo
// the pen's route over the woven logo (fractions of the picture), in writing order: the W first, from the top of its first stroke, then each letter, the underline, the diamond. Each entry is one stroke; between strokes the pen lifts.
const ROUTE = [[[0.2056,0.29],[0.2019,0.291],[0.1989,0.2917],[0.1956,0.2924],[0.1923,0.2935],[0.1894,0.2954],[0.1867,0.2979],[0.1839,0.3011],[0.1811,0.3044],[0.1782,0.3078],[0.1757,0.3111],[0.1732,0.3144],[0.1708,0.3178],[0.1689,0.3211],[0.167,0.3244],[0.1654,0.3278],[0.1636,0.3311],[0.1615,0.3344],[0.1591,0.3377],[0.1564,0.3407],[0.1533,0.3435],[0.15,0.3463],[0.1472,0.3492],[0.1449,0.3522],[0.1433,0.3556],[0.1421,0.3589],[0.1409,0.3622],[0.1397,0.3656],[0.1382,0.3689],[0.1364,0.3722],[0.1339,0.3756],[0.1313,0.3789],[0.1286,0.3822],[0.1263,0.3856],[0.124,0.3889],[0.1218,0.3922],[0.1196,0.3956],[0.1174,0.3989],[0.1153,0.4022],[0.113,0.4056],[0.1109,0.4089],[0.1091,0.4122],[0.1079,0.4156],[0.1069,0.4189],[0.1058,0.4222],[0.1046,0.4256],[0.1033,0.4289],[0.1018,0.4322],[0.0999,0.4355],[0.0974,0.4385],[0.0946,0.4415],[0.0918,0.4445],[0.0896,0.4478],[0.0881,0.4511],[0.0871,0.4544],[0.0864,0.4578],[0.0857,0.4611],[0.0846,0.4644],[0.0834,0.4678],[0.0817,0.4711],[0.0801,0.4744],[0.0785,0.4778],[0.0773,0.4811],[0.0759,0.4844],[0.0741,0.4878],[0.0722,0.4911],[0.0703,0.4944],[0.0691,0.4978],[0.068,0.5011],[0.0669,0.5044],[0.0653,0.5078],[0.0632,0.5111],[0.061,0.5144],[0.059,0.5178],[0.0577,0.5211],[0.0567,0.5244],[0.0559,0.5278],[0.0549,0.5311],[0.0539,0.5344],[0.053,0.5378],[0.0525,0.5411],[0.0519,0.5444],[0.0511,0.5478],[0.0502,0.5511],[0.0494,0.5544],[0.0486,0.5578],[0.0483,0.5611],[0.0479,0.5644],[0.0472,0.5678],[0.0461,0.5711],[0.0444,0.5744],[0.0423,0.5778],[0.0405,0.5811],[0.0391,0.5844],[0.0382,0.5878],[0.0379,0.5911],[0.0378,0.5944],[0.0378,0.5978],[0.0378,0.6011],[0.0378,0.6044],[0.0378,0.6078],[0.0379,0.6111],[0.0382,0.6144],[0.0386,0.6178],[0.0398,0.6211],[0.0417,0.6242],[0.0444,0.627],[0.047,0.6297],[0.0485,0.6324],[0.049,0.6356],[0.0485,0.6389],[0.0479,0.6422],[0.0468,0.6456],[0.0455,0.6489],[0.0444,0.6521],[0.044,0.6545]],[[0.05,0.6311],[0.0528,0.6292],[0.0556,0.6274],[0.0589,0.6251],[0.0622,0.6228],[0.0656,0.621],[0.0689,0.6195],[0.072,0.6178],[0.0746,0.6154],[0.0769,0.6122],[0.0788,0.6089],[0.081,0.6056],[0.0833,0.6022],[0.0855,0.5989],[0.0873,0.5956],[0.0885,0.5922],[0.0897,0.5889],[0.0915,0.5856],[0.0934,0.5822],[0.0959,0.5789],[0.098,0.5756],[0.0995,0.5722],[0.1006,0.5689],[0.1019,0.5656],[0.104,0.5625],[0.1067,0.5595],[0.1095,0.5565],[0.1118,0.5533],[0.1138,0.55],[0.1159,0.5467],[0.1178,0.5433],[0.1198,0.54],[0.1221,0.5368],[0.1246,0.5339],[0.1278,0.5316],[0.1311,0.5298],[0.1344,0.5285],[0.1378,0.5273],[0.1411,0.5261],[0.1444,0.5246],[0.1478,0.5231],[0.1511,0.522],[0.1544,0.5212],[0.1578,0.5201],[0.1611,0.5183],[0.1639,0.5156],[0.1662,0.5122],[0.1678,0.5089],[0.169,0.5056],[0.1703,0.5022],[0.1715,0.4989],[0.1731,0.4957],[0.1751,0.4926],[0.1772,0.4896],[0.179,0.4866],[0.1803,0.4833],[0.1815,0.48],[0.1832,0.4767],[0.1853,0.4733],[0.1871,0.47],[0.1885,0.4667],[0.1895,0.4633],[0.1904,0.46],[0.1919,0.4569],[0.194,0.4541],[0.1964,0.4514],[0.1987,0.4487],[0.2005,0.4456],[0.2018,0.4422],[0.2032,0.4389],[0.2053,0.4359],[0.2077,0.4328],[0.2099,0.4298],[0.2117,0.4267],[0.2135,0.4233],[0.2157,0.42],[0.2178,0.417],[0.22,0.4133]],[[0.1922,0.4544],[0.1886,0.4508],[0.1856,0.4479],[0.1822,0.4452],[0.179,0.4433],[0.1766,0.4424]],[[0.1589,0.5211],[0.1589,0.5247],[0.1587,0.5278],[0.1582,0.5311],[0.1574,0.5344],[0.1565,0.5378],[0.1556,0.5411],[0.1549,0.5444],[0.1546,0.5478],[0.1544,0.5511],[0.1544,0.5544],[0.1544,0.5578],[0.1544,0.5611],[0.1541,0.5644],[0.1537,0.5678],[0.1531,0.5711],[0.1526,0.5744],[0.1522,0.5778],[0.1518,0.5811],[0.1515,0.5844],[0.151,0.5878],[0.1506,0.5911],[0.1503,0.5944],[0.15,0.5978],[0.15,0.6011],[0.15,0.6044],[0.1506,0.6078],[0.1521,0.6111],[0.1539,0.6144],[0.1557,0.6178],[0.1566,0.6211],[0.1567,0.6244],[0.1566,0.6278],[0.1559,0.6311],[0.1547,0.6344],[0.1534,0.6378],[0.1522,0.6405]],[[0.1567,0.6167],[0.1595,0.6149],[0.1622,0.6137],[0.1656,0.6128],[0.1689,0.6118],[0.1722,0.6106],[0.1756,0.6094],[0.1789,0.6084],[0.1822,0.6076],[0.1854,0.6066],[0.188,0.6047],[0.19,0.6021],[0.1918,0.5991],[0.194,0.5961],[0.1965,0.593],[0.1991,0.59],[0.2013,0.5867],[0.2034,0.5833],[0.2055,0.58],[0.2076,0.5767],[0.21,0.5733],[0.2126,0.57],[0.2154,0.5667],[0.2181,0.5633],[0.2204,0.56],[0.2225,0.5568],[0.2251,0.5538],[0.2277,0.5511],[0.23,0.5484],[0.2317,0.5455],[0.2328,0.5422],[0.2341,0.5389],[0.2363,0.5356],[0.239,0.5322],[0.2422,0.529],[0.2455,0.526],[0.2481,0.5229],[0.2502,0.5199],[0.2517,0.5167],[0.2528,0.5133],[0.2537,0.51],[0.2552,0.5067],[0.2573,0.5033],[0.2596,0.5],[0.2619,0.4967],[0.2638,0.4933],[0.2658,0.4902],[0.2682,0.4876],[0.2711,0.4856],[0.2744,0.484],[0.2778,0.4823],[0.2811,0.4812],[0.2844,0.4807],[0.2878,0.481],[0.2911,0.4817],[0.2944,0.4821],[0.2978,0.4822],[0.3011,0.4823],[0.3044,0.4829],[0.3078,0.4844],[0.3107,0.4869],[0.3125,0.49],[0.3134,0.4933],[0.313,0.4967],[0.3119,0.5],[0.3107,0.5033],[0.3093,0.5067],[0.3084,0.51],[0.3079,0.5133],[0.3073,0.5167],[0.3066,0.52],[0.3057,0.5233],[0.3048,0.5267],[0.3039,0.53],[0.303,0.5333],[0.3019,0.5367],[0.3006,0.5399],[0.2988,0.5428],[0.2965,0.5456],[0.2939,0.5483],[0.2912,0.5509],[0.2887,0.5538],[0.2861,0.5568],[0.283,0.5592],[0.2806,0.561]],[[0.3144,0.49],[0.3172,0.4871],[0.3194,0.4843],[0.3217,0.4811],[0.3236,0.4778],[0.3255,0.4744],[0.3274,0.4711],[0.3297,0.4679],[0.3324,0.4651],[0.3356,0.4629],[0.3389,0.4614],[0.3422,0.4603],[0.3456,0.4588],[0.3489,0.457],[0.3519,0.4545],[0.354,0.4518],[0.3555,0.4489],[0.3561,0.4456],[0.3567,0.4422],[0.3574,0.4389],[0.358,0.4362]],[[0.3556,0.4522],[0.3584,0.4542],[0.3611,0.4552],[0.3644,0.4556],[0.3678,0.4556],[0.3711,0.4556],[0.3744,0.4556],[0.3778,0.4556],[0.3811,0.4556],[0.3844,0.4556],[0.3878,0.4556],[0.3911,0.4557],[0.3942,0.4566],[0.3967,0.4584],[0.3982,0.4611],[0.3988,0.4644],[0.3989,0.4678],[0.3989,0.4711],[0.3989,0.4744],[0.3989,0.4778],[0.3989,0.4811],[0.3989,0.4844],[0.3989,0.4878],[0.3989,0.4911],[0.3989,0.4944],[0.3995,0.4978],[0.4007,0.5011],[0.4017,0.5044],[0.4025,0.5078],[0.4025,0.5111],[0.4022,0.5144],[0.4022,0.5178],[0.4022,0.521],[0.4022,0.5234]],[[0.4033,0.5056],[0.407,0.5047],[0.41,0.5043],[0.4133,0.504],[0.4167,0.5032],[0.42,0.5019],[0.4233,0.5006],[0.4267,0.4995],[0.43,0.499],[0.4333,0.4989],[0.4367,0.4988],[0.44,0.4985],[0.4433,0.4979],[0.4467,0.497],[0.45,0.4959],[0.4533,0.4945],[0.4567,0.4931],[0.4596,0.4911],[0.462,0.4886],[0.4637,0.4856],[0.4648,0.4822],[0.4657,0.4789],[0.4666,0.4756],[0.4672,0.4722],[0.4676,0.4689],[0.4678,0.4656],[0.4681,0.4622],[0.469,0.4589],[0.4706,0.4556],[0.4724,0.4522],[0.4741,0.4489],[0.4753,0.4456],[0.4763,0.4422],[0.477,0.4389],[0.4776,0.4356],[0.4778,0.4322],[0.4781,0.4289],[0.479,0.4256],[0.4808,0.4227],[0.4833,0.42],[0.4863,0.4173],[0.489,0.4144],[0.4912,0.4111],[0.4929,0.4078],[0.494,0.4044],[0.4948,0.4011],[0.4957,0.3978],[0.497,0.3944],[0.4984,0.3911],[0.4998,0.3878],[0.5009,0.3844],[0.5016,0.3811],[0.502,0.3778],[0.5026,0.3744],[0.5029,0.3711],[0.5032,0.3678],[0.5033,0.3644],[0.5033,0.3611],[0.5027,0.3581],[0.5012,0.3562],[0.4988,0.3553],[0.4956,0.3553],[0.4922,0.3556],[0.4889,0.3556],[0.4856,0.3556],[0.4822,0.3556],[0.4789,0.3557],[0.4756,0.3561],[0.4722,0.3568],[0.4695,0.3577]],[[0.5022,0.3544],[0.5059,0.354],[0.5089,0.3528],[0.5119,0.3507],[0.5149,0.3478],[0.518,0.3444],[0.5211,0.3411],[0.5244,0.338],[0.5278,0.3353],[0.5308,0.3325],[0.533,0.3298],[0.5345,0.3267],[0.5352,0.3233],[0.5355,0.32],[0.5359,0.3167],[0.5363,0.3133],[0.537,0.31],[0.5379,0.3067],[0.5389,0.3033],[0.5399,0.3],[0.5409,0.2967],[0.5418,0.2933],[0.5427,0.29],[0.5437,0.2867],[0.5449,0.2833],[0.5462,0.28],[0.5477,0.2767],[0.5493,0.2733],[0.5504,0.27],[0.5509,0.2668],[0.5506,0.2643]],[[0.5344,0.33],[0.5373,0.3311],[0.54,0.3314],[0.5433,0.3313],[0.5467,0.3311],[0.55,0.3311],[0.5533,0.3311],[0.5567,0.3311],[0.56,0.3311],[0.5633,0.3311],[0.5667,0.3311],[0.57,0.3311],[0.5733,0.3311],[0.5767,0.3311],[0.58,0.331],[0.5833,0.3301],[0.5867,0.3286],[0.59,0.3266],[0.5933,0.3245],[0.5966,0.3226],[0.5996,0.3204],[0.6026,0.3178],[0.6057,0.3148],[0.6089,0.3118],[0.6122,0.3096],[0.6156,0.3082],[0.6189,0.3078],[0.6222,0.308],[0.6256,0.3079],[0.6289,0.3074],[0.6322,0.3067],[0.6356,0.3058],[0.6389,0.3051],[0.6422,0.3046],[0.6456,0.3044],[0.6489,0.3043],[0.6522,0.304],[0.6556,0.3036],[0.6589,0.303],[0.6622,0.3024],[0.6656,0.3016],[0.6689,0.3004],[0.6722,0.2992],[0.6756,0.2981],[0.6789,0.2972],[0.6822,0.2966],[0.6856,0.296],[0.6889,0.2957],[0.6922,0.2952],[0.6955,0.2939],[0.698,0.2918],[0.7001,0.2889],[0.7022,0.2862],[0.7045,0.2846],[0.7068,0.284]],[[0.6156,0.3067],[0.6154,0.303],[0.6156,0.3],[0.6161,0.2967],[0.6166,0.2933],[0.6173,0.29],[0.6181,0.2867],[0.6192,0.2833],[0.6201,0.28],[0.6208,0.2767],[0.6211,0.2733],[0.6211,0.27],[0.6214,0.2667],[0.622,0.2633],[0.6229,0.26],[0.6243,0.2568],[0.6264,0.2543],[0.629,0.2529],[0.6319,0.2526],[0.6356,0.2533]],[[0.5844,0.3311],[0.5844,0.3347],[0.5844,0.3378],[0.5842,0.3411],[0.5836,0.3444],[0.5827,0.3478],[0.5817,0.3511],[0.5809,0.3544],[0.5804,0.3578],[0.5798,0.3611],[0.5789,0.3644],[0.5777,0.3678],[0.5759,0.3711],[0.5736,0.3744],[0.5715,0.3778],[0.5695,0.3811],[0.568,0.3844],[0.5668,0.3878],[0.5655,0.391],[0.5636,0.394],[0.5615,0.3971],[0.5592,0.4001],[0.5574,0.4033],[0.5564,0.4067],[0.5554,0.41],[0.5543,0.4133],[0.5531,0.4167],[0.5517,0.42],[0.5506,0.4233],[0.5498,0.4267],[0.5493,0.43],[0.5489,0.4333],[0.5485,0.4367],[0.5478,0.44],[0.5468,0.4433],[0.5458,0.4467],[0.5448,0.45],[0.5441,0.4533],[0.5437,0.4567],[0.5434,0.46],[0.5432,0.4633],[0.5429,0.4667],[0.5426,0.47],[0.5423,0.4733],[0.5422,0.4767],[0.542,0.48],[0.5413,0.4833],[0.5399,0.4867],[0.5382,0.4899],[0.5368,0.4923]],[[0.5422,0.47],[0.5386,0.4704],[0.5356,0.4712],[0.5322,0.4726],[0.5289,0.4743],[0.5256,0.4764],[0.5222,0.4782],[0.5189,0.4798],[0.5156,0.4813],[0.5122,0.4832],[0.5089,0.4858],[0.5056,0.4884],[0.5022,0.4907],[0.4989,0.4926],[0.4956,0.4943],[0.4922,0.4962],[0.4889,0.4979],[0.4856,0.4991],[0.4822,0.4998],[0.4789,0.5],[0.4756,0.4999],[0.4722,0.4994],[0.4689,0.4982],[0.4657,0.4962],[0.4632,0.4942]],[[0.5433,0.4678],[0.547,0.4678],[0.55,0.4678],[0.5533,0.4675],[0.5567,0.4668],[0.56,0.4653],[0.5633,0.4629],[0.5667,0.4605],[0.57,0.4584],[0.5733,0.457],[0.5767,0.4561],[0.58,0.4552],[0.5833,0.4541],[0.5867,0.4528],[0.59,0.4514],[0.5933,0.45],[0.5967,0.4485],[0.6,0.4473],[0.6033,0.4462],[0.6067,0.4452],[0.61,0.4436],[0.613,0.4415],[0.6154,0.4388],[0.617,0.4356],[0.6179,0.4322],[0.6188,0.4289],[0.6194,0.4256],[0.6198,0.4222],[0.62,0.4189],[0.6203,0.4156],[0.6209,0.4122],[0.6224,0.4091],[0.6247,0.4066],[0.6273,0.4041],[0.6294,0.4017],[0.6306,0.3989],[0.6312,0.3956],[0.6316,0.3922],[0.6322,0.3889],[0.6329,0.3856],[0.6336,0.3822],[0.6346,0.3789],[0.6359,0.3756],[0.6373,0.3722],[0.639,0.3689],[0.6409,0.3656],[0.6432,0.3622],[0.646,0.3589],[0.6487,0.3557],[0.6516,0.3528],[0.6546,0.3507],[0.6578,0.3492],[0.6611,0.3484],[0.6644,0.348],[0.6678,0.3481],[0.6711,0.3486],[0.6744,0.3498],[0.6774,0.3518],[0.6796,0.3545],[0.681,0.3578],[0.6814,0.3611],[0.6814,0.3644],[0.681,0.3678],[0.6805,0.3711],[0.6794,0.3744],[0.6778,0.3778],[0.6762,0.3811],[0.6743,0.3844],[0.6723,0.3875],[0.67,0.3905],[0.6678,0.3935],[0.6657,0.3964],[0.6635,0.3986],[0.661,0.4001],[0.6578,0.401],[0.6544,0.4018],[0.6511,0.4025],[0.6478,0.4031],[0.6444,0.4038],[0.6411,0.4044],[0.6378,0.4051],[0.6345,0.4053],[0.6321,0.4051]],[[0.6156,0.44],[0.6173,0.4436],[0.6184,0.4467],[0.6197,0.45],[0.6213,0.4531],[0.6237,0.4553],[0.6267,0.4565],[0.63,0.4567],[0.6333,0.4561],[0.6367,0.4553],[0.64,0.4541],[0.6433,0.4528],[0.6467,0.4516],[0.65,0.4507],[0.6533,0.4499],[0.6567,0.449],[0.66,0.448],[0.6633,0.4465],[0.6667,0.4446],[0.67,0.4429],[0.6733,0.4414],[0.6767,0.4404],[0.68,0.4396],[0.6833,0.4388],[0.6867,0.4378],[0.69,0.4362],[0.6933,0.4342],[0.6967,0.432],[0.7,0.4293],[0.7032,0.4265],[0.7062,0.4233],[0.7086,0.42],[0.7103,0.4167],[0.7114,0.4133],[0.7125,0.41],[0.7143,0.4067],[0.7162,0.4033],[0.7179,0.4],[0.719,0.3967],[0.7199,0.3933],[0.7212,0.39],[0.7231,0.3867],[0.7255,0.3834],[0.728,0.3804],[0.7304,0.3774],[0.7322,0.3743],[0.7333,0.3711],[0.734,0.3678],[0.7351,0.3644],[0.7369,0.3611],[0.7393,0.3578],[0.7419,0.3549],[0.7449,0.3531],[0.748,0.3522],[0.7511,0.3522],[0.7544,0.3522],[0.7578,0.3522],[0.7611,0.3522],[0.7644,0.3522],[0.7678,0.3522],[0.7711,0.3522],[0.7744,0.3522],[0.7778,0.3521],[0.781,0.3512],[0.7835,0.3494],[0.7855,0.3467],[0.7869,0.3433],[0.7884,0.34],[0.7906,0.3368],[0.7933,0.334],[0.7957,0.3322]],[[0.7833,0.3511],[0.7844,0.3547],[0.7847,0.3578],[0.7845,0.3611],[0.7839,0.3644],[0.7835,0.3678],[0.7833,0.3711],[0.7833,0.3744],[0.7833,0.3778],[0.7833,0.3811],[0.7833,0.3844],[0.7833,0.3878],[0.7833,0.3911],[0.7832,0.3944],[0.783,0.3978],[0.7831,0.4011],[0.7837,0.4044],[0.7855,0.4075],[0.788,0.4096],[0.7911,0.4111],[0.7944,0.4118],[0.7978,0.4118],[0.8011,0.4114],[0.8044,0.4105],[0.8078,0.4094],[0.8111,0.4084],[0.8144,0.4074],[0.8178,0.406],[0.8211,0.4038],[0.8242,0.4011],[0.8273,0.3978],[0.8303,0.3945],[0.8333,0.3918],[0.8363,0.3891],[0.8384,0.3864],[0.8398,0.3833],[0.8411,0.38],[0.8429,0.3769],[0.8454,0.3739],[0.8474,0.3718]],[[0.6978,0.4311],[0.7,0.4347],[0.7012,0.4378],[0.7021,0.4411],[0.7025,0.4444],[0.7028,0.4475],[0.7033,0.4511]],[[0.3978,0.4578],[0.4006,0.4546],[0.4033,0.4527],[0.4067,0.4509],[0.4098,0.4489],[0.4124,0.4465],[0.4145,0.4433],[0.4161,0.44],[0.4171,0.4367],[0.4182,0.4333],[0.4198,0.43],[0.4218,0.4267],[0.4241,0.4233],[0.4258,0.42],[0.4269,0.4167],[0.4278,0.4133],[0.4284,0.4106],[0.4289,0.4078]],[[0.2167,0.6667],[0.2203,0.6635],[0.2233,0.6617],[0.2267,0.6601],[0.23,0.6589],[0.2333,0.6576],[0.2367,0.6559],[0.24,0.654],[0.2433,0.6522],[0.2467,0.6504],[0.25,0.6487],[0.2533,0.6471],[0.2567,0.6457],[0.26,0.6442],[0.263,0.6423],[0.2661,0.64],[0.2691,0.6376],[0.2722,0.6356],[0.2756,0.634],[0.2789,0.6327],[0.2822,0.6312],[0.2856,0.6296],[0.2889,0.6279],[0.2922,0.6262],[0.2956,0.6247],[0.2989,0.6232],[0.3022,0.6216],[0.3056,0.6203],[0.3089,0.6192],[0.3122,0.6182],[0.3153,0.6167],[0.3183,0.6143],[0.3213,0.6121],[0.3244,0.6106],[0.3278,0.6098],[0.3311,0.6091],[0.3342,0.6076],[0.3373,0.6054],[0.3403,0.6033],[0.3433,0.6017],[0.3467,0.6005],[0.35,0.5991],[0.3533,0.5976],[0.3567,0.5962],[0.36,0.5949],[0.3633,0.5935],[0.3667,0.592],[0.37,0.5904],[0.3733,0.5891],[0.3767,0.5878],[0.38,0.5862],[0.3833,0.5844],[0.3867,0.5828],[0.39,0.5818],[0.3933,0.5813],[0.3967,0.5811],[0.4,0.581],[0.4033,0.5807],[0.4067,0.5801],[0.41,0.5792],[0.4133,0.5785],[0.4167,0.578],[0.42,0.5782],[0.4233,0.5794],[0.4267,0.5815],[0.43,0.5844],[0.4333,0.5875],[0.4367,0.5902],[0.44,0.5929],[0.4433,0.5956],[0.4467,0.5979],[0.45,0.5994],[0.4533,0.6],[0.4567,0.6],[0.46,0.5998],[0.4633,0.5995],[0.4667,0.5992],[0.47,0.5989],[0.4733,0.5989],[0.4767,0.5989],[0.48,0.5988],[0.4833,0.5985],[0.4867,0.5982],[0.49,0.5978],[0.4933,0.5968],[0.4964,0.5949],[0.4994,0.5923],[0.5024,0.5897],[0.5056,0.5877],[0.5089,0.5861],[0.5122,0.5848],[0.5156,0.5835],[0.5189,0.582],[0.5222,0.5807],[0.5256,0.5795],[0.5289,0.578],[0.5319,0.5761],[0.5349,0.5734],[0.538,0.5707],[0.5411,0.5689],[0.5444,0.568],[0.5478,0.5677],[0.5511,0.5672],[0.5544,0.5666],[0.5578,0.5655],[0.5611,0.5639],[0.5644,0.5625],[0.5678,0.5609],[0.5711,0.5593],[0.5744,0.5578],[0.5778,0.5566],[0.5811,0.5555],[0.5844,0.5543],[0.5878,0.5525],[0.5911,0.5502],[0.5944,0.548],[0.5978,0.5465],[0.6011,0.5459],[0.6044,0.5456],[0.6078,0.5452],[0.611,0.5442],[0.614,0.5424],[0.6171,0.54],[0.6201,0.5377],[0.6233,0.5358],[0.6267,0.5342],[0.63,0.5325],[0.6333,0.5303],[0.6367,0.5281],[0.64,0.5266],[0.6433,0.5257],[0.6467,0.5256],[0.65,0.5254],[0.6533,0.5249],[0.6567,0.5243],[0.66,0.5231],[0.6633,0.5216],[0.6667,0.5198],[0.67,0.5179],[0.6733,0.5164],[0.6767,0.5152],[0.68,0.5138],[0.6833,0.5125],[0.6867,0.5113],[0.69,0.5105],[0.6933,0.5101],[0.6967,0.5095],[0.7,0.5083],[0.7033,0.5066],[0.7067,0.5043],[0.71,0.5023],[0.7133,0.5008],[0.7167,0.4994],[0.72,0.4984],[0.7233,0.4975],[0.7267,0.4969],[0.73,0.4963],[0.7333,0.4959],[0.7367,0.4953],[0.74,0.4945],[0.7433,0.4937],[0.7467,0.4927],[0.75,0.4919],[0.7533,0.491],[0.7567,0.4903],[0.76,0.4894],[0.7633,0.4882],[0.7667,0.4868],[0.77,0.4854],[0.7733,0.4839],[0.7767,0.4829],[0.78,0.4824],[0.7833,0.4821],[0.7867,0.4818],[0.79,0.4813],[0.7933,0.4806],[0.7967,0.4797],[0.8,0.4783],[0.8033,0.4768],[0.8067,0.4757],[0.8094,0.4752]],[[0.4389,0.5911],[0.4402,0.5875],[0.4413,0.5844],[0.4426,0.5811],[0.4445,0.5778],[0.4467,0.5744],[0.4488,0.5711],[0.4509,0.5678],[0.4531,0.5644],[0.4558,0.5616],[0.4589,0.5595],[0.4622,0.5582],[0.4656,0.5573],[0.4687,0.556],[0.4717,0.5539],[0.4747,0.5517],[0.4778,0.55],[0.4811,0.5488],[0.4844,0.5483],[0.4878,0.5479],[0.4911,0.5468],[0.4944,0.5449],[0.4978,0.5422],[0.5011,0.5391],[0.5044,0.5361],[0.5072,0.5335],[0.5087,0.532]],[[0.4378,0.5911],[0.4356,0.5947],[0.4341,0.5978],[0.4327,0.6011],[0.4313,0.6044],[0.4297,0.6078],[0.4282,0.6111],[0.4266,0.6144],[0.4245,0.6174],[0.422,0.6197],[0.419,0.6215],[0.416,0.6234],[0.4129,0.6255],[0.4099,0.6274],[0.4067,0.6292],[0.4033,0.631],[0.4,0.6329],[0.397,0.6355],[0.3939,0.638],[0.3909,0.6401],[0.3878,0.642],[0.3844,0.6438],[0.3814,0.6461],[0.3786,0.6489],[0.3759,0.6519],[0.373,0.6549],[0.37,0.6576],[0.3667,0.6596],[0.3633,0.6613],[0.36,0.6629],[0.3568,0.6649],[0.3543,0.6669]],[[0.9144,0.3711],[0.9911,0.4633],[0.9144,0.5556],[0.8378,0.4633],[0.9144,0.4126],[0.9566,0.4633],[0.9144,0.5141],[0.8723,0.4633],[0.9144,0.4495],[0.9259,0.4633],[0.9144,0.4772],[0.9029,0.4633]]];
const knitLogo = document.getElementById('knitLogo'), laserEl = document.getElementById('laser'), logoImg = knitLogo.querySelector('img');
let logoK = 0;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) { renderer = null; }

if (!renderer) {
  root.classList.add('no-gl');
  const follow = () => { const r = root.getBoundingClientRect(), vh = window.innerHeight; chapsOn(-r.top / vh < 0.5 ? 0 : 1); };
  window.addEventListener('scroll', follow, { passive: true }); window.addEventListener('resize', follow); follow();
}
else init();

function chapsOn(i) { chaps.forEach((c, j) => c.classList.toggle('is-on', j === i)); dots.forEach((d, j) => d.classList.toggle('is-on', j === i)); }
function threadColour() { const b = document.querySelector('.sw[aria-pressed="true"]'); const c = b && b.style.getPropertyValue('--c').trim(); return c && c !== '#17171a' ? c : '#0b6b47'; }

function init() {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = !coarse; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.035).texture; pm.dispose();
  scene.environmentIntensity = 0.42;
  const key = new THREE.DirectionalLight(0xffffff, 1.95); key.position.set(3.2, 5, 6); scene.add(key);
  const fill = new THREE.DirectionalLight(0xdfe4ff, 0.4); fill.position.set(-5, 1, 2); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 1.2); rim.position.set(-2, 4, -6); scene.add(rim);
  key.castShadow = !coarse; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.radius = 3;
  Object.assign(key.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 1, far: 20 }); key.shadow.camera.updateProjectionMatrix();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80); camera.position.set(0, 0, 6);
  // the swatches sit on a dark card in the thread colour, so the white yarn reads sharply against it
  const cardMat = new THREE.MeshStandardMaterial({ color: '#06140f', roughness: 0.78, metalness: 0 });
  function cardGeo(w, h, r = 0.45) {
    const sh = new THREE.Shape(), x = -w / 2, y = -h / 2;
    sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r); sh.lineTo(x + w, y + h - r); sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    sh.lineTo(x + r, y + h); sh.quadraticCurveTo(x, y + h, x, y + h - r); sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y);
    return new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 10 });
  }

  // scroll 1: terry
  const terry = terryPatch({ wales: 9, courses: 8 });
  const terryHolder = new THREE.Group(); terryHolder.add(terry); scene.add(terryHolder);
  // a glass heel: it drops onto the pile, sinks in, bounces and settles
  const PAD = { a: 2.7, b: 2.0, c: 0.9, x: 0.2, y: 0.1, z: 30, v: 0, on: false, lift: 0, done: false };
  // clear glass: almost invisible body, sharp highlights, and a bright rim where you look through its edge
  const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.0, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.0, transparent: true, opacity: 0.17, depthWrite: false, envMapIntensity: 3.4, specularIntensity: 1, side: THREE.FrontSide });
  const glassIn = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tint: { value: new THREE.Color('#ffffff') } },
    vertexShader: 'varying vec3 n; varying vec3 v; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 tint; varying vec3 n; varying vec3 v; void main(){ float f = 1. - abs(dot(normalize(n), normalize(v))); float rim = pow(f, 2.6); float line = smoothstep(.62, .9, f) * (1. - smoothstep(.93, 1., f)); gl_FragColor = vec4(mix(tint, vec3(1.), .82), min(1., rim * .85 + line * .6)); }' });
  const pad = new THREE.Group(), padGeo = new THREE.SphereGeometry(1, 96, 48);
  const padIn = new THREE.Mesh(padGeo, glassIn), padOut = new THREE.Mesh(padGeo, glass); padIn.renderOrder = 2; padOut.renderOrder = 3;
  const padSh = new THREE.Mesh(padGeo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); padSh.castShadow = !coarse;   // only its shadow
  pad.add(padIn, padOut, padSh); pad.scale.set(PAD.a, PAD.b, PAD.c); terry.add(pad);
  const terryRows = terry.userData.fabric.children;

  // scroll 2: rib
  const N = coarse ? 12 : 15, RW = coarse ? 13 : 16;
  const rib = ribPatch({ wales: RW, courses: N, accentRow: Math.floor(N / 2), accent: threadColour() });
  const ribHolder = new THREE.Group(); ribHolder.add(rib); scene.add(ribHolder);

  const ribRows = rib.userData.rows, accentMesh = ribRows[rib.userData.accentRow];
  // a bright bead runs along the one coloured yarn, so the eye can follow a single thread through the knit
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  const beadLight = new THREE.PointLight(0xffffff, 0, 3.2, 1.6); bead.add(beadLight); rib.add(bead);
  const tmp = new THREE.Vector3();
  function ringCentre(mesh, u, out) {       // the centre line of a yarn, read back from its tube
    const { tubular, radial } = mesh.userData, pos = mesh.geometry.attributes.position, i = Math.round(clamp(u) * tubular), w = radial + 1;
    out.set(0, 0, 0); for (let j = 0; j < radial; j++) { tmp.fromBufferAttribute(pos, i * w + j); out.add(tmp); } return out.multiplyScalar(1 / radial);
  }
  function draw(mesh, f) { const n = mesh.geometry.index.count; mesh.geometry.setDrawRange(0, Math.floor(n * clamp(f) / 6) * 6); mesh.visible = f > 0.001; }
  function setThread() { const c = threadColour(); rib.userData.setColours('#f3f2ee', '#f3f2ee'); knitLogo.style.setProperty('--lc', c === '#17171a' ? '#0b6b47' : c); bead.material.color.set(c).lerp(new THREE.Color('#ffffff'), 0.35); beadLight.color.set(c); glassIn.uniforms.tint.value.set(c); }
  setThread();
  document.querySelectorAll('.sw').forEach(b => b.addEventListener('click', () => setTimeout(setThread, 0)));

  /* ---------- which scroll we are on ---------- */
  // the light's route as one polyline with distances; the picture is shown slightly enlarged and shifted, so the route is too
  const IMG = { k: 1, dx: 0 }, route = []; { let len = 0; ROUTE.forEach((st, k) => { let L = 0; st.forEach((q, i) => { if (i) L += Math.hypot(q[0] - st[i - 1][0], q[1] - st[i - 1][1]); });
    st.forEach((q, i) => { const x = (q[0] - 0.5) * IMG.k + 0.5 + IMG.dx, y = (q[1] - 0.5) * IMG.k + 0.5; if (i) len += Math.hypot(x - route[route.length - 1].x, y - route[route.length - 1].y); route.push({ x, y, s: len, pen: i > 0 }); }); len += 0.03; }); route.total = len; }
  let ri = 0, fxOn = 0, curD = 0; const lz = { x: -1, y: -1 };
  // the knit starts blank; the logo is uncovered only where the laser has been. inkFx shows the logo layer through a mask the laser paints.
  const inkFx = document.getElementById('inkFx'), ic = inkFx.getContext('2d'), maskCv = document.createElement('canvas'), mc = maskCv.getContext('2d'), inkImg = new Image(), diaEl = knitLogo.querySelector('.dia');
  inkImg.src = '/hero-demo-12/knit-ink.webp'; const RW_ = 640; inkFx.width = inkFx.height = maskCv.width = maskCv.height = RW_;
  // the light is platinum silver; it leaves a soft glow of the same colour behind the black logo
  const LIGHT = [214, 218, 226], mixc = (a, b, k) => a.map((v, i) => Math.round(lerp(v, b[i], k))).join(','), L_GLOW = LIGHT.join(','), L_PALE = mixc(LIGHT, [255, 255, 255], 0.55), L_DEEP = mixc(LIGHT, [20, 20, 40], 0.25);
  const haloFx = document.getElementById('haloFx'), hc = haloFx.getContext('2d'), tmpCv = document.createElement('canvas'), tc = tmpCv.getContext('2d'); haloFx.width = haloFx.height = tmpCv.width = tmpCv.height = 320;
  const sDia = (() => { let i = route.length - 1; while (i > 0 && route[i].pen) i--; return route[i].s / route.total; })();   // where on the route the diamond begins
  let passId = -2, lastP = null, full = false, revI = 0;
  function reveal(on, k, w, LOOP, u, lz) {
    if (!inkImg.complete || !inkImg.naturalWidth) return;
    const id = !on ? -1 : reduce ? -3 : w <= 0 ? -1 : Math.floor(w / LOOP);
    if (id !== passId) { passId = id; mc.clearRect(0, 0, RW_, RW_); lastP = null; full = false; revI = 0; if (reduce && on) { mc.fillRect(0, 0, RW_, RW_); full = true; } }
    let fade = 1, dk = reduce && on ? 1 : 0;
    if (on && !reduce && w > 0) {
      if (u <= 1) { const d = clamp(u) * route.total; mc.lineCap = mc.lineJoin = 'round'; mc.lineWidth = RW_ * 0.085; mc.strokeStyle = mc.fillStyle = '#000';
        // uncover the route up to where the laser is now (worked out from the route itself, so it is complete at any frame rate)
        while (revI < route.length - 1 && route[revI].s <= d) { const p0 = route[revI], p1 = route[revI + 1], f = clamp((d - p0.s) / Math.max(1e-5, p1.s - p0.s)), x0 = p0.x * RW_, y0 = p0.y * RW_;
          if (p1.pen) { mc.beginPath(); mc.moveTo(x0, y0); mc.lineTo(lerp(x0, p1.x * RW_, f), lerp(y0, p1.y * RW_, f)); mc.stroke(); } else { mc.beginPath(); mc.arc(x0, y0, RW_ * 0.0425, 0, 6.2832); mc.fill(); }
          if (route[revI + 1].s <= d) revI++; else break; }
        dk = clamp((u - sDia) / (1 - sDia) * 1.6); }
      else if (u > 1) { if (!full) { mc.fillRect(0, 0, RW_, RW_); full = true; } dk = 1; fade = 1 - ease(((w % LOOP) - (LOOP - 0.9)) / 0.9); }
    }
    ic.globalCompositeOperation = 'source-over'; ic.clearRect(0, 0, RW_, RW_); ic.drawImage(inkImg, 0, 0, RW_, RW_); ic.globalCompositeOperation = 'destination-in'; ic.drawImage(maskCv, 0, 0);
    inkFx.style.opacity = fade.toFixed(3); diaEl.style.opacity = (0.9 * dk * fade).toFixed(3);
    tc.globalCompositeOperation = 'source-over'; tc.clearRect(0, 0, 320, 320); tc.drawImage(inkFx, 0, 0, 320, 320); tc.globalCompositeOperation = 'source-in'; tc.fillStyle = `rgb(${L_DEEP})`; tc.fillRect(0, 0, 320, 320);
    hc.clearRect(0, 0, 320, 320); hc.filter = 'blur(5px)'; hc.globalAlpha = 0.9; hc.drawImage(tmpCv, 0, 0); hc.drawImage(tmpCv, 0, 0); hc.filter = 'none'; hc.globalAlpha = 1;
    haloFx.style.opacity = ((0.55 + 0.12 * Math.sin(performance.now() / 1000 * 2.2)) * fade).toFixed(3);
  }
  // the light: the same glowing bead that ran along the coloured yarn, now rushing along the letters and lighting the knit around it
  const fx = document.getElementById('laserFx'), fc = fx.getContext('2d'), trail = [], sparks = []; let fxClear = true;
  function drawLaser(t, dt, on) {
    const D = knitLogo.clientWidth, dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.round(D * dpr);
    if (fx.width !== W) { fx.width = fx.height = W; }
    if (on <= 0.001 || lz.x < 0) { if (!fxClear) { fc.clearRect(0, 0, W, W); fxClear = true; } return; }
    fxClear = false; fc.clearRect(0, 0, W, W);
    const hot = L_GLOW, pale = L_PALE, deep = L_DEEP;
    // crisp, like current running down a wire: a fine bright line with a short tail, and a small sharp point at its tip
    const u = W / 100, LEN = 0.12, d1 = curD, d0 = d1 - LEN, flick = 0.88 + 0.12 * Math.sin(t * 47) * Math.sin(t * 19); fc.lineCap = fc.lineJoin = 'round';
    for (let i = ri + 1; i > 0; i--) { const a = route[i - 1], b = route[i]; if (!b || a.s > d1) continue; if (b.s < d0 || !b.pen) break;      // back along this stroke only
      const f0 = clamp((d0 - a.s) / Math.max(1e-6, b.s - a.s)), f1 = clamp((d1 - a.s) / Math.max(1e-6, b.s - a.s)), x0 = lerp(a.x, b.x, f0) * W, y0 = lerp(a.y, b.y, f0) * W, x1 = lerp(a.x, b.x, f1) * W, y1 = lerp(a.y, b.y, f1) * W;
      const q = clamp((lerp(a.s, b.s, f1) - d0) / LEN), al = q * q * on * flick;
      fc.strokeStyle = `rgba(${deep},${(0.5 * al).toFixed(3)})`; fc.lineWidth = u * (1.2 + 2.2 * q); fc.beginPath(); fc.moveTo(x0, y0); fc.lineTo(x1, y1); fc.stroke();
      fc.strokeStyle = `rgba(${hot},${(0.95 * al).toFixed(3)})`; fc.lineWidth = u * (0.6 + 1.3 * q); fc.beginPath(); fc.moveTo(x0, y0); fc.lineTo(x1, y1); fc.stroke();
      fc.strokeStyle = `rgba(255,255,255,${(0.95 * al).toFixed(3)})`; fc.lineWidth = u * (0.2 + 0.45 * q); fc.beginPath(); fc.moveTo(x0, y0); fc.lineTo(x1, y1); fc.stroke(); }
    const px = lz.x * W, py = lz.y * W; let r = u * 5 * flick, g = fc.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(${pale},${(0.95 * on).toFixed(3)})`); g.addColorStop(0.28, `rgba(${hot},${(0.7 * on).toFixed(3)})`); g.addColorStop(0.6, `rgba(${deep},${(0.22 * on).toFixed(3)})`); g.addColorStop(1, `rgba(${deep},0)`); fc.fillStyle = g; fc.beginPath(); fc.arc(px, py, r, 0, 6.2832); fc.fill();
    fc.fillStyle = `rgba(255,255,255,${on.toFixed(3)})`; fc.beginPath(); fc.arc(px, py, u * 0.85, 0, 6.2832); fc.fill();
  }
  let step = -1, prev = -1, t0 = 0, inView = false, raf = 0, hold = 0, holdT = 0, dragging = false, dragX = 0, pull = 0, pullT = 0;
  function measure() {
    const r = root.getBoundingClientRect(), vh = window.innerHeight;
    inView = r.top < vh * 0.98 && r.bottom > vh * 0.02;
    const want = r.top > vh * 0.55 ? -1 : (-r.top / vh < 0.5 ? 0 : 1);
    if (want !== step) { prev = step; step = want; t0 = performance.now(); chapsOn(step); root.dataset.step = step; }
    if (inView && !raf) raf = requestAnimationFrame(frame);
  }
  window.addEventListener('scroll', measure, { passive: true }); window.addEventListener('resize', () => { size(); measure(); });

  // the canvas covers the whole stage; the fabric sits where the (invisible) slot is, and is free to spill out of it
  let unit = 1, fit = 2;
  function setFov(v) { if (Math.abs(camera.fov - v) > 0.01) { camera.fov = v; camera.updateProjectionMatrix(); } }
  function size() {
    const W = stage.clientWidth, H = stage.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (W < 2 || H < 2) return;
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    const sr = stage.getBoundingClientRect(), l = lens.getBoundingClientRect();
    const cx = l.left - sr.left + l.width / 2, cy = l.top - sr.top + l.height / 2;
    camera.aspect = W / H; camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H); camera.updateProjectionMatrix();
    unit = l.width / H;
    fit = 2 * Math.min(W - cx - 12, l.width * 0.62) / H * 3.215;   // widest a swatch may be, in world units, and still sit whole on the stage
  }

  /* ---------- touch: press the loops, pull the rib ---------- */
  lens.addEventListener('pointerdown', e => { dragging = true; dragX = e.clientX; holdT = 1; lens.setPointerCapture(e.pointerId); });
  lens.addEventListener('pointermove', e => { if (dragging && step === 1) pullT = clamp(Math.abs(e.clientX - dragX) / (lens.clientWidth * 0.45)); });
  const up = () => { dragging = false; holdT = 0; pullT = 0; };
  lens.addEventListener('pointerup', up); lens.addEventListener('pointercancel', up);

  /* ---------- the ring on the sock and the thread to the magnifier ---------- */
  const spot = { x: 0, y: 0, on: 0 };
  function linkUp(dt, lensK) {
    const s = stage.getBoundingClientRect(), p = photo.getBoundingClientRect(), l = lens.getBoundingClientRect();
    const i = Math.max(0, step), lk2 = i === 1 ? logoK : 0, tx = p.left - s.left + lerp(SPOT[i][0], LOGO[0], lk2) * p.width, ty = p.top - s.top + lerp(SPOT[i][1], LOGO[1], lk2) * p.height;
    const k = 1 - Math.exp(-dt * 7);
    if (!spot.on) { spot.x = tx; spot.y = ty; } spot.x += (tx - spot.x) * k; spot.y += (ty - spot.y) * k;
    spot.on += ((step >= 0 ? 1 : 0) - spot.on) * k;
    const rr = Math.max(14, p.width * lerp(0.075, 0.112, lk2));   // at the logo the ring is big enough to hold the whole of it, diamond included
    ring.setAttribute('cx', spot.x.toFixed(1)); ring.setAttribute('cy', spot.y.toFixed(1)); ring.setAttribute('r', Math.max(0, rr * (0.6 + 0.4 * spot.on)).toFixed(1));
    mini.style.left = spot.x.toFixed(1) + 'px'; mini.style.top = spot.y.toFixed(1) + 'px'; mini.style.width = mini.style.height = (2 * 1.3873 * Math.max(0, rr * (0.6 + 0.4 * spot.on))).toFixed(1) + 'px';   // the glass picture is 1.3873x the circle it frames (border + shadow)
    const inL = step === 1, cx = l.left - s.left + (inL ? loupe.offsetLeft : l.width / 2), cy = l.top - s.top + (inL ? loupe.offsetTop : l.height / 2), dx = cx - spot.x, dy = cy - spot.y, L = Math.hypot(dx, dy) || 1;
    const ax = spot.x + dx / L * rr * 1.17, ay = spot.y + dy / L * rr * 1.17, er = inL ? loupe.offsetWidth / 2 * 1.156 + 5 : l.width * 0.4, bx = cx - dx / L * er, by = cy - dy / L * er;
    const sag = Math.min(60, L * 0.12);
    link.setAttribute('d', `M${ax.toFixed(1)} ${ay.toFixed(1)} Q${((ax + bx) / 2).toFixed(1)} ${((ay + by) / 2 + sag).toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`);
    svg.style.opacity = mini.style.opacity = (spot.on * clamp(lensK * 1.4)).toFixed(3);
    link.style.stroke = ring.style.stroke = threadColour();
  }

  let last = performance.now();
  function frame(now) {
    raf = 0; const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;
    let s = (now - t0) / 1000; if (reduce) s = 99;
    hold += (holdT - hold) * (1 - Math.exp(-dt * 9)); pull += (pullT - pull) * (1 - Math.exp(-dt * 9));

    const sw = prev >= 0 && step >= 0 && s < 0.5;                 // changing between the two
    const showT = (sw && s < 0.26) ? prev : step;                  // which fabric is on stage
    let lensK = step < 0 ? 1 - ease(s / 0.35) : (prev < 0 ? ease((s - 0.1) / 0.5) : 1 - Math.sin(Math.PI * clamp(s / 0.5)));
    if (reduce) lensK = step < 0 ? 0 : 1;
    cv.style.opacity = clamp(lensK).toFixed(3);
    // step 2 lives inside the magnifier: the canvas is cut to its circle and the dark glass sits behind it
    const inLoupe = showT === 1, lk = inLoupe ? Math.max(0.001, clamp(lensK)) : 0.001;
    loupe.style.transform = loupeHi.style.transform = `translate(-50%,-50%) scale(${lk.toFixed(4)})`;
    loupe.style.opacity = loupeHi.style.opacity = inLoupe ? clamp(lensK * 1.6).toFixed(3) : '0';
    if (inLoupe) {
      const sr = stage.getBoundingClientRect(), l = lens.getBoundingClientRect();
      cv.style.clipPath = `circle(${Math.max(0, loupe.offsetWidth / 2 * lk - 0.5).toFixed(1)}px at ${(l.left - sr.left + loupe.offsetLeft).toFixed(1)}px ${(l.top - sr.top + loupe.offsetTop).toFixed(1)}px)`;
    } else cv.style.clipPath = 'none';
    lens.style.setProperty('--blob', (showT === 0 && step === 0 ? clamp(lensK) : 0).toFixed(3));
    linkUp(dt, lensK);

    terryHolder.visible = showT === 0; ribHolder.visible = showT === 1;
    const a = showT === step ? (sw ? s - 0.26 : s) : 99;         // seconds this fabric has been playing

    if (terryHolder.visible) {
      // 1 the base knits in, 2 the pile stands up in a wave, 3 a heel lands twice, 4 it springs back
      const knit = ease((a - 0.35) / 1.2), rise = clamp((a - 1.15) / 1.1);
      terryRows.forEach((m, j) => draw(m, clamp(knit * 1.6 - (j / terryRows.length) * 0.6)));
      terry.userData.pileMesh.visible = rise > 0.001;
      // the glass: gravity, the pile pushing back, a little friction, so it lands, sinks, bounces and comes to rest
      if (a < 2.4) { PAD.done = false; if (hold < 0.3) { PAD.on = false; PAD.z = 30; } }
      if (a >= 2.4 && a < 90 && !PAD.done) { PAD.done = true; PAD.on = true; PAD.z = 6.2; PAD.v = 0; PAD.age = 0; PAD.lift = 4.2; }
      if (hold > 0.3 && !PAD.on) { PAD.on = true; PAD.z = 6.2; PAD.v = 0; PAD.age = 0; }
      if (hold > 0.3) PAD.lift = (PAD.age || 0) + 0.7;
      if (PAD.on) {
        PAD.age = (PAD.age || 0) + dt; const up = PAD.age > PAD.lift, n = 4, h = dt / n;
        for (let i = 0; i < n; i++) {
          const pen = 0.7 - (PAD.z - PAD.c); let acc = up ? 26 : -30 - 46 * hold;
          if (pen > 0) acc += 42 * pen * (1 + 3 * pen) - (PAD.v < 0 ? 16 : 2) * PAD.v;
          PAD.v += acc * h; PAD.z += PAD.v * h;
          if (PAD.z - PAD.c < 0.2) { PAD.z = PAD.c + 0.2; PAD.v = Math.max(0, PAD.v); }
        }
        if (PAD.z > 26) PAD.on = false;
      }
      pad.visible = PAD.on; pad.position.set(PAD.x, PAD.y, PAD.z);
      pad.rotation.set(0.05 * Math.sin(t * 1.3), 0.04 * Math.cos(t * 1.1), 0);
      terry.userData.setPad(PAD.on ? PAD : null, t, rise >= 1 ? 1 : back(rise), reduce ? 0 : dt);
      terryHolder.scale.setScalar(fit / 9.8);
      terryHolder.rotation.set(-0.9 + 0.03 * Math.sin(t * 0.3), lerp(-0.38, 0.16, ease(a / 7)) + Math.sin(t * 0.22) * 0.03, 0);
      terryHolder.position.set(0, -0.06 * unit, 0);
    }
    if (!ribHolder.visible) setFov(30);
    if (step !== 1) { logoK = 0; root.classList.remove('is-logo'); }
    if (ribHolder.visible) {
      // the knit is simply there, all white: it is pulled open and pulls itself back. Then the magnifier goes to the logo.
      ribRows.forEach(m => draw(m, 1));
      const o1 = ease((a - 0.7) / 1.1), rel = spring((a - 2.3) / 1.0), moving = a > T_MOVE - 0.15;
      let open = o1 * (1 - 0.72 * rel);
      open = reduce ? 0 : clamp(Math.max(open, moving ? 0 : pull)) * (1 - ease((a - T_MOVE + 0.5) / 0.5));
      rib.userData.setOpen(open);
      const turn = 0;
      logoK = ease((a - T_MOVE) / 0.9); root.classList.toggle('is-logo', moving);
      // inside the magnifier the camera opens up so that the circle covers exactly what the whole view used to: same framing, same perspective
      const f = loupe.offsetWidth / stage.clientHeight, wpp = 3.215 / loupe.offsetWidth;
      setFov(2 * Math.atan(Math.tan(Math.PI / 12) / f) * 180 / Math.PI);
      ribHolder.scale.setScalar(0.5 - 0.1 * open);
      ribHolder.rotation.set(lerp(0.04, 0.36, turn), lerp(-0.1, -0.82, turn) + Math.sin(t * 0.4) * 0.025, 0);
      ribHolder.position.set((loupe.offsetLeft - lens.clientWidth / 2) * wpp, -(loupe.offsetTop - lens.clientHeight / 2) * wpp, 0);
      bead.visible = false; beadLight.intensity = 0;
    }
    // the woven logo: a close-up picture inside the magnifier, with the light travelling along its letters
    { const on = step === 1 && showT === 1 && logoImg.complete && logoImg.naturalWidth > 0, k = on ? ease((a - T_MOVE - 0.45) / 0.7) : 0; knitLogo.style.opacity = k.toFixed(3); if (on) cv.style.opacity = (clamp(lensK) * (1 - k)).toFixed(3);   // the 3D knit hands over to the picture
      const PASS = 7.5, HOLD = 4.5, LOOP = PASS + HOLD, w = a - T_MOVE - 1.3, u = on && !reduce && w > 0 ? (w % LOOP) / PASS : -1;
      reveal(on, k, w, LOOP, u, lz);
      if (u >= 0 && u <= 1) { const d = u * route.total; if (d < route[ri].s) ri = 0; while (ri < route.length - 2 && route[ri + 1].s <= d) ri++;
        const p0 = route[ri], p1 = route[ri + 1], f = p1.pen ? clamp((d - p0.s) / Math.max(1e-5, p1.s - p0.s)) : 1, tx = lerp(p0.x, p1.x, f), ty = lerp(p0.y, p1.y, f);
        lz.x = tx; lz.y = ty; curD = d;
        fxOn = clamp(u * 40) * clamp((1 - u) * 40) * k; }
      else { fxOn = 0; lz.x = -1; }
      drawLaser(t, dt, fxOn);
    }
    renderer.render(scene, camera);
    if (inView) raf = requestAnimationFrame(frame);
  }
  if ('ResizeObserver' in window) new ResizeObserver(() => { size(); if (!raf) raf = requestAnimationFrame(frame); }).observe(stage);
  size(); measure();
}
