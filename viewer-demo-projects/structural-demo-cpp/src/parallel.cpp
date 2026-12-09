#include "structural_demo/parallel.h"

#include <cmath>
#include <future>
#include <numeric>

namespace structural_demo {

int ClassN::read_primary(const DemoRequest& request) {
  const auto value = request.amount + static_cast<int>(request.id.size());
  trace_.record("ClassN", "readPrimary", std::to_string(value));
  return value;
}

int ClassO::read_secondary(const DemoRequest& request) {
  const auto value = std::accumulate(request.tags.begin(), request.tags.end(), 0,
                                     [](int total, const std::string& tag) { return total + static_cast<int>(tag.size()); });
  trace_.record("ClassO", "readSecondary", std::to_string(value));
  return value;
}

int ClassP::compute(const DemoRequest& request) {
  ++runs_;
  const auto value = static_cast<int>(std::lround(std::sqrt(request.amount * request.amount + runs_)));
  trace_.record("ClassP", "compute", std::to_string(value) + ":" + std::to_string(runs_));
  return value;
}

ParallelResult ClassM::execute(const DemoRequest& request) {
  trace_.record("ClassM", "execute", request.id);
  auto primary = std::async(std::launch::async, [&] { return primary_.read_primary(request); });
  auto secondary = std::async(std::launch::async, [&] { return secondary_.read_secondary(request); });
  auto computed = std::async(std::launch::async, [&] { return worker_.compute(request); });
  std::vector<int> parts{primary.get(), secondary.get(), computed.get()};
  const auto value = std::accumulate(parts.begin(), parts.end(), 0);
  trace_.record("ClassM", "merge", std::to_string(value));
  return {value, std::move(parts)};
}

}  // namespace structural_demo
