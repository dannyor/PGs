#pragma once

#include "structural_demo/core.h"

namespace structural_demo {

struct StructuralSystem {
  TraceLog trace;
  ClassF class_f{trace};
  ClassG class_g{trace};
  ClassE class_e{class_f, class_g, trace};
  ClassI class_i{trace};
  ClassJ class_j{trace};
  ClassK class_k{trace};
  ClassL class_l{trace};
  ClassH class_h{class_i, class_j, class_k, class_l, trace};
  ClassN class_n{trace};
  ClassO class_o{trace};
  ClassP class_p{trace};
  ClassM class_m{class_n, class_o, class_p, trace};
  ClassR class_r{trace};
  ClassS class_s{trace};
  ClassT class_t{trace};
  ClassQ class_q{class_r, class_s, class_t, trace};
  ClassB class_b{trace};
  ClassC class_c{trace};
  ClassD class_d{class_e, class_h, class_m, class_q, trace};
  ClassA class_a{class_b, class_c, class_d, trace};
};

}  // namespace structural_demo
