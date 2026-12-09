#include "structural_demo/simple.h"

#include <algorithm>
#include <cmath>

namespace structural_demo {

RuleDecision ClassF::evaluate(const DemoRequest& request) {
  const auto priority = std::find(request.tags.begin(), request.tags.end(), "priority") != request.tags.end();
  const auto adjusted = std::max(0, static_cast<int>(std::lround(request.amount * 1.1)) + (priority ? 5 : 0));
  const auto accepted = adjusted <= 100;
  trace_.record("ClassF", "evaluate", std::to_string(adjusted) + ":" + (accepted ? "true" : "false"));
  return {accepted, adjusted};
}

int ClassG::apply(const std::string& account, int delta) {
  auto& value = totals_[account];
  value += delta;
  trace_.record("ClassG", "apply", account + ":" + std::to_string(value));
  return value;
}

int ClassG::read(const std::string& account) const {
  const auto position = totals_.find(account);
  return position == totals_.end() ? 0 : position->second;
}

std::pair<bool, int> ClassE::execute(const DemoRequest& request) {
  trace_.record("ClassE", "execute", request.id);
  const auto decision = rules_.evaluate(request);
  if (!decision.accepted) return {false, state_.read(request.account)};
  return {true, state_.apply(request.account, decision.adjusted)};
}

}  // namespace structural_demo
