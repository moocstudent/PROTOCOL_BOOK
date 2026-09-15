-- match_pair.lua — atomically pair one waiting player with the nearest rating.
--
-- KEYS[1] = match:{book}:pool    (score = rating)
-- KEYS[2] = match:{book}:since   (score = enqueue time)
-- ARGV[1] = userId of the longest-waiting player
-- ARGV[2] = that player's current window, in rating points
--
-- Returns { me, myRating, other, otherRating } with both removed from the pool,
-- or an empty table when nobody fits yet (or "me" was already taken).

local me = ARGV[1]
local window = tonumber(ARGV[2])

local score = redis.call('ZSCORE', KEYS[1], me)
if not score then
  return {}                                   -- another matcher instance got here first
end
local rating = tonumber(score)

-- first member that is not me, from a WITHSCORES reply { member, score, member, score, ... }
local function firstOther(reply)
  for i = 1, #reply, 2 do
    if reply[i] ~= me then
      return reply[i], tonumber(reply[i + 1])
    end
  end
  return nil, nil
end

local upId, upScore = firstOther(redis.call('ZRANGEBYSCORE', KEYS[1],
  tostring(rating), tostring(rating + window), 'WITHSCORES', 'LIMIT', 0, 2))
local downId, downScore = firstOther(redis.call('ZREVRANGEBYSCORE', KEYS[1],
  tostring(rating), tostring(rating - window), 'WITHSCORES', 'LIMIT', 0, 2))

local other, otherScore = upId, upScore
if downId and (not upId or (rating - downScore) < (upScore - rating)) then
  other, otherScore = downId, downScore
end
if not other then
  return {}
end

redis.call('ZREM', KEYS[1], me, other)
redis.call('ZREM', KEYS[2], me, other)
return { me, tostring(rating), other, tostring(otherScore) }
