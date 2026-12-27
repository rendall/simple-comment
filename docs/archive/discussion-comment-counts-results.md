# Discussion count measurements

[Plan A2](discussion-comment-counts.md#measurement) · [#596](https://github.com/rendall/simple-comment/issues/596) · 27 December 2026

**Proceed with page counts. Defer popularity.** For the default 25 rows, counts added 11.7 ms at the 95th percentile. Global ranking added 394.5 ms, even though the same API returns only 25 summaries. The cost of ranking depends on the entire matching set.

## Prototype results

Times in milliseconds show median / p95. Each difference compares p95 values, with positive numbers indicating more time. The first eight rows are the original series. The last three repeat borderline cases on freshly seeded databases.

| Case               |  Baseline |        Counts |    Popularity | Counts minus base | Popularity minus base | Popularity minus counts |
| ------------------ | --------: | ------------: | ------------: | ----------------: | --------------------: | ----------------------: |
| n25                | 2.3 / 6.2 |   11.4 / 18.0 | 324.5 / 400.8 |              11.7 |                 394.5 |                   382.8 |
| in50               | 1.7 / 2.2 |   18.2 / 21.1 |   17.7 / 21.0 |              18.9 |                  18.8 |                    -0.1 |
| out50              | 2.2 / 4.4 |   21.4 / 29.6 |   68.7 / 95.0 |              25.1 |                  90.5 |                    65.4 |
| big25              | 1.9 / 4.0 | 125.7 / 159.6 | 285.6 / 316.6 |             155.7 |                 312.7 |                   157.0 |
| big50              | 2.2 / 5.3 | 134.3 / 258.2 | 276.0 / 308.5 |             252.8 |                 303.2 |                    50.3 |
| sparse             | 1.9 / 5.7 |     6.3 / 8.7 | 287.2 / 345.2 |               3.0 |                 339.6 |                   336.5 |
| title              | 1.9 / 3.1 |   11.6 / 16.7 |   21.2 / 33.9 |              13.5 |                  30.7 |                    17.2 |
| older              | 2.3 / 5.9 |   26.2 / 35.9 |   43.8 / 56.6 |              30.0 |                  50.7 |                    20.7 |
| repeat out50       | 1.9 / 2.4 |   18.8 / 23.3 |   60.0 / 68.6 |              20.9 |                  66.2 |                    45.3 |
| repeat big50       | 2.0 / 8.7 | 141.4 / 209.9 | 283.6 / 352.0 |             201.1 |                 343.3 |                   142.2 |
| confirmation big50 | 2.2 / 6.5 | 140.6 / 157.3 | 280.8 / 370.8 |             150.7 |                 364.2 |                   213.5 |

### Review of the large page

We paused after big50 exceeded the +250 ms local review point by 2.838 ms. The two slowest counts took 258.184 and 273.629 ms. The next two runs added 201.130 and 150.740 ms at p95, with similar medians. Across all 90 observations per variant, the counts p95 was 187.861 ms against 6.546 ms for baseline, a difference of 181.315 ms. Independent engineering review supported continuing with counts and rechecking the delivered code. These results do not guarantee a ceiling on larger threads or hosted latency.

The +100 ms ordinary and +250 ms large-page review points remain unchanged. Global ranking exceeded both in the relevant unfiltered cases. Even for sparse, ranking visited all matching threads. The narrower out50 comparison was close to +100 ms for popularity and added 66.2 ms on repeat. No sort option ships.

## Work per request

All three variants read roots through parentId_1. The root cursor examined 251 keys and 250 documents. Counts added one covered id_1 query examining 26 or 51 keys and zero documents **before** traversal. MongoDB 7 omits internal traversal reads from those cursor totals. The descendant columns below come from the known fixture. The last column shows parentId_1 access counter increments for counts / ranking in separate untimed reads, including the original root lookup. Baseline used it once.

| Case   | Search, order, page, limit | Matching roots | Page descendants | Ranking descendants | Index accesses |
| ------ | -------------------------- | -------------: | ---------------: | ------------------: | -------------: |
| n25    | All, newest, 1, 25         |            250 |              350 |               10000 |     122 / 1327 |
| in50   | Local, newest, 1, 50       |             50 |              700 |                 700 |      247 / 247 |
| out50  | Region, newest, 1, 50      |            150 |              700 |                2560 |      247 / 747 |
| big25  | All, newest, 3, 25         |            250 |             6840 |               10000 |     306 / 1327 |
| big50  | All, newest, 2, 50         |            250 |             7340 |               10000 |     431 / 1327 |
| sparse | All, newest, 5, 25         |            250 |               50 |               10000 |      76 / 1327 |
| title  | Local, title, 1, 25        |             50 |              350 |                 700 |      122 / 247 |
| older  | Remote, oldest, 2, 50      |            100 |              950 |                1860 |      251 / 501 |

The in50 and out50 searches display the same 50 IDs and counts. Expanding the search from 50 to 150 matches left count traversal at 700 descendants while ranking rose to 2,560. No collection scan, reported spill or timeout occurred. Execution statistics were collected separately. Per-traversal peak memory and internal key counts were unavailable.

## Reproduction conditions

- Start from [a432dc0](https://github.com/rendall/simple-comment/commit/a432dc0273a55113520835b25af00c169fc3581f). The clean [checklist tip](https://github.com/rendall/simple-comment/commit/56b0d63435c0f1031955614b65b29101b5aec818) differed only by the two planning documents. Linux x86-64, AMD EPYC 9V74, nine visible CPUs, Node 24.23.0, Yarn 1.22.22, MongoDB 7.0.26 on loopback with a 256 MiB WiredTiger cache and [all five indexes](../../scripts/database-indexes.ts). MongoDB 8.2.1 could not initialize its CPU allocator in this sandbox.
- Bundle the same `src/functions/topic.ts` handler for Node with esbuild and external packages. Time an anonymous handler invocation through serialized response, excluding test assertions, network delivery to the browser and rendering. Change only the summary read in disposable copies. Count after paging with one exact-ID traversal. For ranking, apply the same root search, traverse every match, project away descendants, then sort by published count descending, creation descending and ascending public and database IDs before skip and limit.
- Seed SC596-v1 is deterministic. For roots 000–249 use public names `/post/NNN`, titles ending in the number, and one creation date per ten roots in descending order. Prefix titles with Region Local for 000–049, World for 050–149 and Region Remote for the rest. Permanent IDs for 000 and 001 differ only in case. Thread sizes in order are 0, 28, 48 × 14, 2,300, 2,100, 2,000, 47 × 20, 50 × 2, 60 × 19 and 40 × 18.
- Number children from zero. Every fourth starts at the root and others reply to their predecessor, except each large thread starts with a 64-deep chain. Delete positions with remainder 1 modulo 23, otherwise hold remainder 2 modulo 17, alternating manual and automatic holds. Omit approval at every remaining fifth position. Use 180-character live text. Compare each response with seed-derived rows, totals and continuation. Verify the page-three winner (2,070 published), a search excluding it, ties at positions 25 and 26, zero counts, an empty page and exact case handling.
- Correctness checks rejected an initial scratch substitution that lost a dollar sign in MongoDB variable names. No timings were used from it. After correction, check each response, including the IDs passed to counting. Warm each variant three times, rotate the starting variant each round and collect 30 samples per case. Use the mean of the middle two for the median and the nearest rank for p95. Load testing was local only.

## Final counts verification

Repeated all eight comparisons against the original baseline with the delivered [query](../../src/lib/topic-query.ts) (Git blob `7163943480174f23501419729796a216334c66a3`). Every response matched the seed. No case triggered a review point, collection scan, reported spill or timeout. The largest observed p95 increase was 144.7 ms on the 50-row page containing three large discussions. The default 25-row page added 6.25 ms. A second reviewer found that deriving the page work from numeric ID suffixes missed 28 descendants for four cases. The work table now uses exact IDs. Request verification and timings always used exact IDs.

Matching production builds with the same API setting produced identical widget JavaScript, CSS and deferred Markdown assets by SHA-256. Initial JavaScript and CSS totaled 224,328 bytes (70,016 gzip) and the combined budget measurement was 325,304 (111,281 gzip). All four budgets passed. Cypress passed 38 checks on built assets with intercepted API responses, including one initial widget script, deferred Markdown and list navigation at 375 and 1,280 px.

| Series | Case   |  Baseline |        Counts | Counts minus base p95 |
| ------ | ------ | --------: | ------------: | --------------------: |
| final  | n25    | 1.2 / 3.8 |    8.6 / 10.1 |                   6.2 |
| final  | in50   | 1.4 / 2.0 |   16.3 / 18.0 |                  16.0 |
| final  | out50  | 1.5 / 2.3 |   15.8 / 25.1 |                  22.8 |
| final  | big25  | 1.6 / 2.3 | 101.9 / 116.7 |                 114.4 |
| final  | big50  | 1.7 / 3.8 | 122.6 / 148.5 |                 144.7 |
| final  | sparse | 1.2 / 6.6 |    5.0 / 37.7 |                  31.0 |
| final  | title  | 1.2 / 2.5 |     8.1 / 9.5 |                   7.0 |
| final  | older  | 1.4 / 2.1 |   16.7 / 21.7 |                  19.6 |

## Individual timings

Milliseconds in request order within each series.

```text
first n25 base 6.245,2.991,2.196,1.667,2.322,2.441,1.623,1.867,2.02,1.641,1.883,2.067,2.588,3.947,1.655,1.405,2.38,1.838,1.119,3.249,3.814,2.261,6.037,3.36,1.949,2.726,8.518,3.965,2.612,1.877
first n25 counts 10.113,12.304,13.951,15.567,12.874,9.616,9.604,10.851,11.235,10.508,12.318,17.963,9.701,11.071,11.286,10.934,10.172,8.407,8.274,11.864,15.603,170.331,16.934,12.57,15.026,11.466,13.707,12.206,10.346,10.404
first n25 pop 339.956,328.571,327.787,359.592,331.669,341.811,323.594,315.814,302.905,323.893,343.171,292.157,314.005,285.904,328.617,318.273,325.127,294.737,270.816,346.58,400.755,376.062,349.088,306.754,305.189,330.645,464.462,301.093,284.401,295.864
first in50 base 1.698,1.786,1.684,1.468,1.849,1.883,1.963,1.644,1.52,1.726,1.98,2.103,1.854,1.608,1.736,1.761,1.934,1.51,1.456,2.629,1.695,2.102,1.771,1.975,1.733,1.622,1.941,1.371,2.186,1.494
first in50 counts 20.887,17.19,18.504,15.495,19.035,17.245,16.261,19.045,19.553,17.372,19.593,21.119,18.529,20.493,20.064,16.511,17.975,15.952,16.27,28.974,16.684,19.36,17.953,16.99,17.089,19.747,17.267,19.692,16.943,19.587
first in50 pop 18.729,17.988,17.251,17.571,18.002,15.885,16.611,18.293,17.192,20.272,18.181,19.534,15.716,20.41,16.888,20.525,21.031,16.891,115.318,19.913,17.596,20.325,16.818,16.774,20.147,17.717,16.365,17.654,16.887,17.519
first out50 base 2.839,2.309,1.937,2.086,1.835,2.366,1.814,3.032,2.053,2.304,4.442,2.933,2.245,7.938,1.891,2.236,2.694,3.92,1.756,1.796,1.83,2.094,2.514,3.33,2.143,2.063,2.224,2.199,3.021,1.907
first out50 counts 21.986,29.579,18.03,19.328,19.655,20.761,19.201,18.654,20.371,23.75,30.025,20.684,18.288,21.39,24.62,24.917,19.825,22.918,23.606,20.9,19.248,21.118,21.913,24.925,19.746,29.507,21.773,28.265,21.343,27.857
first out50 pop 67.661,60.352,59.463,65.734,62.008,64.149,69.739,60.059,70.313,76.545,87.853,66.266,81.322,114.873,64.281,84.127,69.363,74.703,70.485,71.828,64.141,70.997,74.378,65.444,56.497,66.277,67.958,72.212,58.721,94.956
first big25 base 1.805,2.425,3.663,1.851,6.578,3.965,2.244,3.787,3.446,1.59,1.889,2.083,1.766,2.341,1.533,3.744,1.585,2.483,1.672,1.626,1.687,1.76,1.845,1.849,1.475,1.541,2.069,1.933,1.984,3.929
first big25 counts 125.785,135.9,133.388,125.701,132.21,130.137,127.039,163.008,120.781,136.118,134.536,111.964,159.636,145.466,118.685,108.174,129.167,115.083,112.583,147.059,114.142,123.318,119.788,111.595,104.352,112.224,108.594,130.493,117.074,147.587
first big25 pop 293.244,290.406,327.329,285.418,291.255,315.509,313.146,316.343,292.675,272.527,287.347,285.791,283.043,316.644,249.563,250.786,242.531,274.042,281.865,301.059,291.962,272.362,299.266,268.945,293.072,282.086,271.896,271.946,268.986,283.919
first big50 base 2.015,2.162,2.414,2.356,2.261,5.346,2.645,1.621,2.528,2.663,1.756,1.627,3.783,1.663,1.967,7.263,2.916,2.63,2.218,2.569,2.188,2.036,1.719,3.662,1.808,1.871,1.955,1.953,2.238,3.257
first big50 counts 127.842,258.184,125.837,134.271,141.324,138.728,134.26,137.355,117.7,121.197,128.011,125.879,126.163,131.848,152.526,273.629,134.845,135.858,133.738,132.079,127.016,172.19,138.791,144.981,142.863,128.651,136.361,127.026,131.023,136.184
first big50 pop 298.089,273.75,259.788,294.666,295.862,239.36,267.983,272.613,260.328,286.025,285.848,273.935,249.496,248.166,264.912,262.581,282.023,284.637,276.295,319.154,308.498,275.694,276.794,281.392,291.115,265.369,274.089,279.74,257.901,295.482
first sparse base 1.208,1.966,5.651,1.799,1.765,1.669,1.007,1.798,1.599,1.164,1.949,3.832,1.357,1.743,7.43,2.916,2.668,2.491,2.635,2.65,2.107,1.579,1.811,2.513,1.649,2.866,1.605,1.494,2.513,3.239
first sparse counts 4.959,5.693,7.084,7.37,6.573,5.231,4.743,5.56,6.381,5.735,5.9,7.064,6.123,6.535,15.67,6.603,6.01,5.97,5.817,7.852,5.458,6.894,6.465,6.122,8.676,5.536,8.53,8.433,5.988,7.67
first sparse pop 259.71,274.453,266.134,353.431,288.983,271.005,263.637,259.571,296.875,267.524,294.254,274.077,345.22,312.026,264.523,296.481,275.751,274.617,304.363,285.337,276.147,293.026,298.534,270.754,295.139,322.191,284.121,322.307,291.964,315.184
first title base 2.299,1.875,2.018,1.462,1.906,1.815,2.568,2.102,3.134,1.843,1.719,2.044,1.369,3.525,2.086,2.977,1.821,2.669,1.938,2.096,1.765,1.957,1.848,1.732,1.818,1.835,2.025,1.822,1.728,2.062
first title counts 11.128,11.217,10.726,12.017,13.886,12.115,14.82,16.666,10.008,20.024,13.328,9.016,8.858,10.395,13.471,13.694,11.916,12.18,9.863,10.117,9.98,11.297,13.88,13.22,12.808,10.867,13.219,8.518,9.87,10.887
first title pop 17.946,17.772,33.858,19.418,22.791,21.546,24.412,18.26,21.116,21.846,24.987,21.678,19.857,54.34,19.355,24.09,18.118,21.076,25.687,19.782,16.771,27.015,21.355,24.527,17.436,30.284,25.375,15.745,16.425,19.324
first older base 2.035,1.773,2.116,2.692,1.846,2.196,1.831,2.135,2.678,1.967,2.238,2.396,2.12,4.101,2.721,1.788,5.62,14.242,2.645,2.619,3.389,5.916,3.377,2.485,1.768,2.109,1.786,1.487,2.321,3.774
first older counts 22.601,22.254,27.496,26.375,24.059,29.885,21.744,28.312,26.616,23.052,29.422,36.623,27.87,34.332,26.021,19.89,23.686,35.905,26.878,26.352,27.455,30.571,34.029,22.277,20.114,24.767,19.706,18.272,21.214,23.318
first older pop 42.259,45.881,42.381,47.36,40.645,40.383,48.808,41.217,41.953,42.68,44.246,40.494,48.449,45.532,41.806,41.195,46.19,156.751,45.333,45.882,41.005,43.444,44.166,50.463,44.775,56.602,40.596,45.539,42.881,37.746
repeat out50 base 2.048,2.104,1.736,1.75,2.55,1.893,2.14,2.001,2.379,2.054,2.183,2.089,1.809,1.904,1.956,1.472,1.865,1.919,2.326,1.862,2.104,1.712,1.876,1.888,1.806,2.215,1.845,1.908,1.701,2.041
repeat out50 counts 21.213,22.805,16.858,20.555,20.102,22.527,21.711,20.672,17.647,16.53,17.256,17.861,16.42,16.371,17.449,16.076,18.704,19.958,20.405,16.824,18.807,16.374,19.095,23.304,23.753,19.424,17.895,17.045,18.227,22.346
repeat out50 pop 61.369,61.063,53.67,68.405,59.055,59.533,61.98,64.08,61.004,68.579,64.083,54.705,58.789,57.682,53.203,60.691,62.545,59.65,61.47,69.41,57.589,57.754,58.932,60.145,57.573,59.921,58.485,62.599,61.225,58.642
repeat big50 base 2.345,1.678,1.775,1.762,1.722,1.671,1.788,4.043,1.879,2.383,2.293,2.15,4.26,1.863,2.018,1.739,8.734,1.845,1.879,1.745,1.716,1.821,2.35,30.116,2,5.091,2.604,2.367,2.182,3.87
repeat big50 counts 131.606,147.507,135.432,131.082,137.602,129.894,128.64,140.132,139.645,131.211,129.719,209.864,142.744,144.92,145.449,135.283,137.463,153.575,127.653,127.164,144.048,223.278,157.24,136.007,151.055,166.385,148.889,143.762,162.679,187.861
repeat big50 pop 267.889,249.869,250.936,287.075,311.349,276.364,280.895,268.447,324.354,263.623,260.604,269.545,260.174,275.286,294.805,290.346,382.125,268.761,275.511,271.725,286.303,339.202,336.197,318.657,303.557,352.048,299.577,300.659,338.906,274.357
confirmation big50 base 2.236,1.978,2.051,2.038,2.017,9.827,2.194,2.894,2.515,1.892,2.159,1.737,2.057,3.282,2.183,2.198,1.719,2.758,2.198,1.789,3.222,1.969,6.546,1.807,2.537,2.031,2.337,3.136,2.106,1.927
confirmation big50 counts 140.233,146.509,157.396,144.448,126.991,126.622,129.76,141.127,152.049,157.286,140.923,143.857,140.904,153.312,150.599,134.94,135.4,141.89,124.67,130.186,135.656,145.818,146.361,154.034,138.237,134.74,132.999,136.765,135.062,124.781
confirmation big50 pop 293.9,322.06,319.957,264.382,283.902,290.723,260.999,259.002,266.156,290.382,314.151,304.272,282.955,276.211,271.777,275.165,270.765,255.731,277.872,267.088,273.257,285.158,408.494,284.328,277.34,282.632,278.998,370.758,299.371,252.331
final n25 base 1.053,1.663,1.062,1.394,1.212,1.21,1.204,1.369,1.434,1.188,1.098,1.208,3.833,1.447,1.378,1.476,1.341,1.061,4.596,1.366,1.266,1.236,1.058,1.091,1.127,1.066,1.023,1.26,1.117,1.135
final n25 counts 7.58,9.64,8.399,8.803,7.332,9.052,8.736,7.878,7.87,8.463,8.347,9.353,9.098,9.86,9.154,9.196,8.259,8.11,12.974,10.083,9.902,8.239,8.837,8.362,9.599,8.025,8.431,8.329,9.159,8.39
final in50 base 1.25,1.976,1.674,1.764,1.215,1.437,1.178,2.035,1.374,1.601,1.053,1.448,1.092,1.653,1.347,1.742,1.184,1.717,1.294,1.364,1.413,1.748,1.179,1.423,1.173,1.439,1.085,1.731,1.219,1.863
final in50 counts 16.743,17.729,17.293,17.699,17.886,17.259,17.146,17.475,21.56,16.48,16.564,16.16,15.54,15.438,16.353,17.971,14.6,15.862,16.303,14.425,14.835,15.589,14.613,14.67,15.184,14.878,15.327,16.637,14.628,17.89
final out50 base 1.498,1.663,1.411,1.496,1.445,1.932,1.09,1.737,1.624,3.918,1.339,1.393,1.457,2.309,1.647,1.643,1.293,1.551,1.15,1.478,1.201,1.422,1.763,1.663,1.303,1.36,1.368,1.703,1.206,1.45
final out50 counts 15.296,15.382,15.582,16.735,16.803,16.695,17.044,19.359,16.812,25.111,17.678,16.725,209.275,25.032,14.836,15.569,14.781,14.761,14.492,14.918,14.525,14.428,15.239,18.31,14.742,14.84,14.212,20.046,16.134,16.048
final big25 base 1.31,1.844,1.154,1.581,1.057,1.74,1.117,1.59,1.356,1.547,1.066,1.687,1.283,10.399,1.536,2.339,2.061,1.757,1.104,1.593,1.371,1.697,1.165,1.876,1.179,1.576,1.18,1.609,1.251,1.553
final big25 counts 100.288,103.28,101.104,106.914,101.634,99.422,112.604,93.898,97.676,97.249,96.923,98.09,115.112,273.466,102.586,98.663,96.982,99.233,102.069,108.751,99.788,95.535,95.972,108.209,112.022,107.938,107.319,116.715,111.517,108.642
final big50 base 2.407,1.853,1.184,1.93,1.412,2.676,1.536,2.02,1.425,1.97,1.149,1.659,1.076,1.766,1.159,3.568,3.123,2.039,1.358,5.776,1.454,1.729,1.279,2.039,1.282,1.621,3.822,1.398,1.194,1.652
final big50 counts 127.231,114.774,113.337,117.771,132.491,122.428,118.207,121.179,131.963,136.764,136.539,125.2,124.277,122.736,304.441,143.389,148.548,131.78,113.23,112.529,113.199,112.764,132.517,116.597,119.845,117.146,144.922,129.178,113.873,114.857
final sparse base 0.958,1.213,0.897,1.141,1.311,1.593,1.256,4.741,3.629,75.197,6.643,1.505,1.433,1.22,1.372,1.05,0.944,2.367,1.338,1.677,0.905,1.199,0.983,1.161,1.307,1.236,1.006,1.198,1.068,1.29
final sparse counts 4.653,4.345,4.702,4.506,4.446,4.32,4.56,10.168,37.675,59.951,15.051,7.466,5.219,4.59,4.354,4.628,6.225,13.443,6.108,5.21,4.972,4.904,5.018,4.787,5.426,5.75,4.907,5.349,4.536,5.711
final title base 0.981,1.252,1.149,1.196,0.948,1.919,1.138,3.683,1.093,1.345,1.083,1.165,1.082,2.488,2.248,1.679,1.264,1.22,0.976,1.205,1.219,1.124,1.286,1.411,1.144,1.116,1.063,1.522,1.327,1.044
final title counts 7.452,7.94,7.865,8.099,8.639,9.055,7.834,8.253,7.685,7.823,7.996,9.464,8.194,8.483,7.951,9.673,8.308,8.158,8.032,7.624,7.58,7.623,7.585,7.875,8.075,8.267,9.019,9.087,8.006,8.65
final older base 1.621,1.607,1.226,1.505,1.174,2.556,1.745,1.702,1.649,1.588,1.452,1.572,1.44,1.43,1.1,1.35,1.261,1.409,1.058,1.869,1.138,2.078,1.219,1.625,1.103,1.723,1.263,1.433,1.237,1.722
final older counts 16.739,17.524,16.233,18.936,16.96,16.965,18.478,19.338,27.69,19.268,19.53,15.573,15.555,15.242,15.584,15.786,17.108,17.217,16.856,16.466,16.689,16.629,15.785,15.218,16.602,16.175,15.741,16.486,17.335,21.655
```
